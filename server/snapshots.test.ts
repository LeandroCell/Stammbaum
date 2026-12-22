// @vitest-environment node
import { beforeEach, describe, expect, it } from "vitest";
import type { Snapshot, StoredTree, Tree } from "../src/data/types.js";
import type { Db } from "./db.js";
import { type Call, createSignedInClient, createTestClient } from "./testClient.js";
import { createTestDb } from "./testDb.js";

const treeOf = (...names: string[]): Tree => ({
  people: names.map((name) => ({ id: name, firstName: name, lastName: "Muster" })),
  families: [],
});

describe("snapshots", () => {
  let db: Db;
  let anna: Call;
  let ben: Call;
  let revision: number;
  beforeEach(async () => {
    db = await createTestDb();
    anna = await createSignedInClient(db, "Anna");
    ben = await createSignedInClient(db, "Ben");
    revision = 0;
    await save(anna, treeOf("Erika"));
    await db.query("DELETE FROM tree_snapshots");
  });

  async function save(call: Call, tree: Tree, replacesTree?: boolean) {
    const res = await call("PUT", "/api/tree", { body: { baseRevision: revision, tree, replacesTree } });
    expect(res.status).toBe(200);
    revision = (await res.json()).revision;
  }
  const list = async () => (await (await anna("GET", "/api/snapshots")).json()) as Snapshot[];
  const restore = (call: Call, snapshotId: unknown, baseRevision = revision) =>
    call("POST", "/api/restorations", { body: { snapshotId, baseRevision } });
  const load = async () => (await (await anna("GET", "/api/tree")).json()) as StoredTree;
  const passTime = (minutes: number) =>
    db.query("UPDATE tree_snapshots SET created_at = created_at - make_interval(mins => $1)", [minutes]);

  it("keeps the state before an import, with its own date and user", async () => {
    await db.query("UPDATE tree_state SET updated_at = '2026-03-01T12:00:00Z'");
    await save(ben, treeOf("Neu", "Neuer"), true);
    expect(await list()).toEqual([
      { id: expect.any(Number), savedAt: "2026-03-01T12:00:00.000Z", savedBy: "Anna", peopleCount: 1 },
    ]);
  });

  it("keeps a state when another user goes on", async () => {
    await save(ben, treeOf("Erika", "Uwe"));
    await save(ben, treeOf("Erika", "Uwe", "Eva"));
    expect((await list()).map((s) => s.savedBy)).toEqual(["Anna"]);
    await save(anna, treeOf("Erika"));
    expect((await list()).map((s) => [s.savedBy, s.peopleCount])).toEqual([["Ben", 3], ["Anna", 1]]);
  });

  it("keeps a state of the same user only every 15 minutes", async () => {
    await save(anna, treeOf("A"));
    expect(await list()).toHaveLength(1);
    await passTime(14);
    await save(anna, treeOf("B"));
    expect(await list()).toHaveLength(1);
    await passTime(2);
    await save(anna, treeOf("C"));
    expect(await list()).toHaveLength(2);
  });

  it("always keeps the state before an import, however recent the last one is", async () => {
    await save(anna, treeOf("A"), true);
    await save(anna, treeOf("B"), true);
    expect(await list()).toHaveLength(2);
  });

  it("keeps nothing when a save conflicts", async () => {
    const body = { baseRevision: revision - 1, tree: treeOf("X"), replacesTree: true };
    expect((await ben("PUT", "/api/tree", { body })).status).toBe(409);
    expect(await list()).toEqual([]);
  });

  it("lets only one of two simultaneous imports through and keeps one state", async () => {
    const body = { baseRevision: revision, tree: treeOf("X"), replacesTree: true };
    const answers = await Promise.all([anna("PUT", "/api/tree", { body }), ben("PUT", "/api/tree", { body })]);
    expect(answers.map((res) => res.status).sort()).toEqual([200, 409]);
    expect(await list()).toHaveLength(1);
  });

  it("restores a state and keeps the one it replaces", async () => {
    await save(anna, treeOf("Import"), true);
    const [before] = await list();
    const res = await restore(ben, before.id);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ revision: revision + 1, tree: treeOf("Erika") });
    expect(await load()).toEqual({ revision: revision + 1, tree: treeOf("Erika") });

    const [replaced] = await list();
    expect(replaced).toMatchObject({ savedBy: "Anna", peopleCount: 1 });
    await restore(anna, replaced.id, revision + 1);
    expect((await load()).tree).toEqual(treeOf("Import"));
    expect((await list())[0].savedBy).toBe("Ben");
  });

  it("restores nothing over a change made meanwhile", async () => {
    await save(anna, treeOf("Import"), true);
    const [before] = await list();
    const res = await restore(ben, before.id, revision - 1);
    expect(res.status).toBe(409);
    expect((await res.json()).current).toEqual({ revision, tree: treeOf("Import") });
    expect(await list()).toEqual([before]);
  });

  it("says so when the state is gone", async () => {
    expect((await restore(anna, 4711)).status).toBe(404);
    expect((await load()).revision).toBe(revision);
    expect(await list()).toEqual([]);
  });

  it.each([["1"], [1.5], [-1], [undefined], [2 ** 40]])("refuses %j as a state", async (id) => {
    expect((await restore(anna, id)).status).toBe(400);
  });

  it("keeps the last 50 states and can still restore the oldest", async () => {
    for (let i = 1; i <= 52; i++) await save(anna, treeOf(...Array.from({ length: i }, (_, n) => `P${n}`)), true);
    const states = await list();
    expect(states).toHaveLength(50);
    // Erika alone and the first import were dropped.
    expect(states.map((s) => s.peopleCount)).toEqual(Array.from({ length: 50 }, (_, i) => 51 - i));

    await restore(anna, states[49].id);
    expect((await load()).tree.people).toHaveLength(2);
    expect(await list()).toHaveLength(50);
  });

  it("needs a session", async () => {
    const stranger = createTestClient(db);
    expect((await stranger("GET", "/api/snapshots")).status).toBe(401);
    expect((await restore(stranger, 1)).status).toBe(401);
  });
});
