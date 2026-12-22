// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { publicRoutes } from "./app.js";
import type { Db } from "./db.js";
import { createSignedInClient, createTestClient } from "./testClient.js";
import { createTestDb } from "./testDb.js";

const erika = { id: "p1", firstName: "Erika", lastName: "Muster" };

describe("app", () => {
  let db: Db;
  beforeEach(async () => {
    db = await createTestDb();
  });

  it("reports health after reaching the database", async () => {
    const res = await createTestClient(db)("GET", "/api/health");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });

  it("answers unknown paths and methods in the common error format", async () => {
    const call = await createSignedInClient(db);
    const unknown = await call("GET", "/api/nope");
    expect(unknown.status).toBe(404);
    expect(await unknown.json()).toEqual({ error: { code: "NOT_FOUND", message: expect.any(String) } });
    expect((await call("DELETE", "/api/tree")).status).toBe(405);
  });

  it.each([
    ["GET", "/api/tree", undefined],
    ["PUT", "/api/tree", { baseRevision: 0, tree: { people: [erika], families: [] } }],
    ["GET", "/api/files/3f2b8c1e-5a77-4c0e-9d55-0123456789ab", undefined],
    ["POST", "/api/files", {}],
    ["GET", "/api/snapshots", undefined],
    ["DELETE", "/api/snapshots", undefined],
    ["POST", "/api/restorations", { snapshotId: 1, baseRevision: 0 }],
    ["POST", "/api/errors", { name: "TypeError" }],
    ["GET", "/api/nope", undefined],
  ])("rejects %s %s without a session", async (method, path, body) => {
    const res = await createTestClient(db)(method, path, { body });
    expect(res.status).toBe(401);
    const stored = await db.query<{ revision: number }>("SELECT revision FROM tree_state");
    expect(stored[0].revision).toBe(0);
  });

  it("is open to strangers only for the health check and signing in", () => {
    expect(publicRoutes).toEqual(["GET /api/health", "POST /api/session"]);
  });

  it("saves a tree and returns it on the next load", async () => {
    const call = await createSignedInClient(db);
    const saved = await call("PUT", "/api/tree", {
      body: { baseRevision: 0, tree: { people: [erika], families: [] } },
    });
    expect(saved.status).toBe(200);
    expect(await saved.json()).toEqual({ revision: 1 });

    const loaded = await call("GET", "/api/tree");
    expect(await loaded.json()).toEqual({ revision: 1, tree: { people: [erika], families: [] } });
    expect(loaded.headers.get("Cache-Control")).toBe("no-store");
  });

  it("lets exactly one of two simultaneous saves win and hands the loser the current tree", async () => {
    const call = await createSignedInClient(db);
    const save = (firstName: string) =>
      call("PUT", "/api/tree", {
        body: { baseRevision: 0, tree: { people: [{ ...erika, firstName }], families: [] } },
      });
    const responses = await Promise.all([save("Anna"), save("Berta")]);

    expect(responses.map((r) => r.status).sort()).toEqual([200, 409]);
    const conflict = await responses.find((r) => r.status === 409)!.json();
    expect(conflict.error.code).toBe("CONFLICT");
    const current = await (await call("GET", "/api/tree")).json();
    expect(conflict.current).toEqual(current);
  });

  it.each(["{broken", {}, { baseRevision: "0", tree: { people: [], families: [] } }, { baseRevision: 0, tree: {} }])(
    "rejects a malformed save: %j",
    async (body) => {
      const call = await createSignedInClient(db);
      const res = await call("PUT", "/api/tree", { body });
      expect(res.status).toBe(400);
    }
  );

  it("hides internal errors from the client and keeps their text out of the log", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const broken: Db = { query: () => Promise.reject(new Error("secret: Erika Muster")) };
    const res = await createTestClient(broken)("GET", "/api/health");
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain("Erika");
    expect(log).toHaveBeenCalledOnce();
    expect(JSON.stringify(log.mock.calls)).not.toContain("Erika");
    log.mockRestore();
  });
});
