// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Snapshot, Tree } from "../src/data/types.js";
import type { Db } from "./db.js";
import { type Call, createSignedInClient, createTestClient } from "./testClient.js";
import { createTestDb } from "./testDb.js";

describe("cleaning up files", () => {
  let db: Db;
  let call: Call;
  let revision: number;
  beforeEach(async () => {
    db = await createTestDb();
    call = await createSignedInClient(db);
    revision = 0;
  });

  async function addFile(ageInDays = 31): Promise<string> {
    const [{ id }] = await db.query<{ id: string }>(
      `INSERT INTO files (type, data, uploaded_at)
       VALUES ('application/pdf', 'x', now() - make_interval(days => $1)) RETURNING id`,
      [ageInDays]
    );
    return `/api/files/${id}`;
  }
  const treeWith = (photo?: string, document?: string): Tree => ({
    people: [
      { id: "a", firstName: "Anna", lastName: "Muster", ...(photo && { photos: [{ id: "p", url: photo }] }) },
      { id: "b", firstName: "Ben", lastName: "Muster", ...(document && { documents: [{ id: "d", title: "D", url: document }] }) },
    ],
    families: [],
  });
  // As an import, so that every save keeps a state and then cleans up.
  async function save(tree: Tree) {
    const res = await call("PUT", "/api/tree", { body: { baseRevision: revision, tree, replacesTree: true } });
    expect(res.status).toBe(200);
    revision = (await res.json()).revision;
  }
  const exists = async (url: string) => (await call("GET", url)).status === 200;
  const deleteSnapshots = () => call("DELETE", "/api/snapshots");

  it("removes an old file nothing refers to, but not a fresh one", async () => {
    const [old, fresh] = [await addFile(31), await addFile(29)];
    await save(treeWith());
    expect(await exists(old)).toBe(false);
    expect(await exists(fresh)).toBe(true);
  });

  it("keeps files of the current tree and of every kept state, however old", async () => {
    const [photo, document] = [await addFile(400), await addFile(400)];
    await save(treeWith(photo, document));
    await save(treeWith(photo));
    await save(treeWith());
    expect([await exists(photo), await exists(document)]).toEqual([true, true]);

    const snapshots = (await (await call("GET", "/api/snapshots")).json()) as Snapshot[];
    await call("POST", "/api/restorations", { body: { snapshotId: snapshots[1].id, baseRevision: revision } });
    expect([await exists(photo), await exists(document)]).toEqual([true, true]);
  });

  // Copied from the address bar, a link names the whole address.
  it.each(["photos", "documents", "sources"])("keeps a file linked with its whole address in %s", async (list) => {
    const file = await addFile(400);
    const entry = { id: "e", url: `https://stammbaum.example${file}?size=thumb`, ...(list !== "photos" && { title: "T" }) };
    await save({ people: [{ id: "a", firstName: "Anna", lastName: "Muster", [list]: [entry] }], families: [] });
    await save(treeWith());
    expect(await exists(file)).toBe(true);
    await deleteSnapshots();
    expect(await exists(file)).toBe(false);
  });

  it("removes a file once the last state with it was dropped", async () => {
    const photo = await addFile();
    await save(treeWith(photo));
    for (let i = 0; i < 50; i++) await save(treeWith());
    expect(await exists(photo)).toBe(true);
    await save(treeWith());
    expect(await exists(photo)).toBe(false);
  });

  it("doesn't fail a save that succeeded when cleaning up fails", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const broken: Db = {
      query: (sql, params) =>
        sql.includes("DELETE FROM files") ? Promise.reject(new Error("Anna Muster")) : db.query(sql, params),
    };
    call = await createSignedInClient(broken, "Anna");
    await save(treeWith());
    expect(log).toHaveBeenCalledOnce();
    expect(String(log.mock.calls[0])).not.toContain("Muster");
    log.mockRestore();
  });

  describe("deleting all earlier states", () => {
    it("removes them with the files only they had, even recent ones", async () => {
      const [gone, current, unsaved] = [await addFile(1), await addFile(1), await addFile(1)];
      await save(treeWith(gone, current));
      await save(treeWith(undefined, current));
      expect((await deleteSnapshots()).status).toBe(200);
      expect(await (await call("GET", "/api/snapshots")).json()).toEqual([]);
      expect(await exists(gone)).toBe(false);
      expect(await exists(current)).toBe(true);
      // Someone may just be filling in the form it belongs to.
      expect(await exists(unsaved)).toBe(true);
      expect((await (await call("GET", "/api/tree")).json()).tree).toEqual(treeWith(undefined, current));
    });

    it("removes the files later when it fails the first time", async () => {
      const photo = await addFile(1);
      await save(treeWith(photo));
      await save(treeWith());
      const log = vi.spyOn(console, "error").mockImplementation(() => {});
      const broken: Db = {
        query: (sql, params) =>
          sql.includes("DELETE FROM files") ? Promise.reject(new Error("offline")) : db.query(sql, params),
      };
      const brokenCall = await createSignedInClient(broken, "Anna");
      expect((await brokenCall("DELETE", "/api/snapshots")).status).toBe(500);
      log.mockRestore();
      expect(await exists(photo)).toBe(true);
      expect((await deleteSnapshots()).status).toBe(200);
      expect(await exists(photo)).toBe(false);
    });

    it("is fine with nothing to delete", async () => {
      expect((await deleteSnapshots()).status).toBe(200);
    });

    it("needs a session", async () => {
      await save(treeWith());
      expect((await createTestClient(db)("DELETE", "/api/snapshots")).status).toBe(401);
      expect(await db.query("SELECT 1 FROM tree_snapshots")).toHaveLength(1);
    });
  });
});
