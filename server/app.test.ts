// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "./app.js";
import type { Db } from "./db.js";
import { createTestDb } from "./testDb.js";

const signedIn = async () => ({ id: "user-1", name: "test" });
const signedOut = async () => null;
const erika = { id: "p1", firstName: "Erika", lastName: "Muster" };

function request(method: string, path: string, body?: unknown) {
  return new Request(`http://localhost${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("app", () => {
  let db: Db;
  beforeEach(async () => {
    db = await createTestDb();
  });

  it("reports health after reaching the database", async () => {
    const res = await createApp({ db, authenticate: signedOut })(request("GET", "/api/health"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });

  it("answers unknown paths and methods in the common error format", async () => {
    const app = createApp({ db, authenticate: signedIn });
    const unknown = await app(request("GET", "/api/nope"));
    expect(unknown.status).toBe(404);
    expect(await unknown.json()).toEqual({ error: { code: "NOT_FOUND", message: expect.any(String) } });
    expect((await app(request("DELETE", "/api/tree"))).status).toBe(405);
  });

  it.each([
    ["GET", "/api/tree", undefined],
    ["PUT", "/api/tree", { baseRevision: 0, tree: { people: [erika], families: [] } }],
    ["GET", "/api/nope", undefined],
  ])("rejects %s %s without a session", async (method, path, body) => {
    const res = await createApp({ db, authenticate: signedOut })(request(method, path, body));
    expect(res.status).toBe(401);
    const stored = await db.query<{ revision: number }>("SELECT revision FROM tree_state");
    expect(stored[0].revision).toBe(0);
  });

  it("saves a tree and returns it on the next load", async () => {
    const app = createApp({ db, authenticate: signedIn });
    const saved = await app(request("PUT", "/api/tree", { baseRevision: 0, tree: { people: [erika], families: [] } }));
    expect(saved.status).toBe(200);
    expect(await saved.json()).toEqual({ revision: 1 });

    const loaded = await app(request("GET", "/api/tree"));
    expect(await loaded.json()).toEqual({ revision: 1, tree: { people: [erika], families: [] } });
    expect(loaded.headers.get("Cache-Control")).toBe("no-store");
  });

  it("lets exactly one of two simultaneous saves win and hands the loser the current tree", async () => {
    const app = createApp({ db, authenticate: signedIn });
    const save = (firstName: string) =>
      app(request("PUT", "/api/tree", { baseRevision: 0, tree: { people: [{ ...erika, firstName }], families: [] } }));
    const responses = await Promise.all([save("Anna"), save("Berta")]);

    expect(responses.map((r) => r.status).sort()).toEqual([200, 409]);
    const conflict = await responses.find((r) => r.status === 409)!.json();
    expect(conflict.error.code).toBe("CONFLICT");
    const current = await (await app(request("GET", "/api/tree"))).json();
    expect(conflict.current).toEqual(current);
  });

  it.each(["{broken", {}, { baseRevision: "0", tree: { people: [], families: [] } }, { baseRevision: 0, tree: {} }])(
    "rejects a malformed save: %j",
    async (body) => {
      const res = await createApp({ db, authenticate: signedIn })(request("PUT", "/api/tree", body));
      expect(res.status).toBe(400);
    }
  );

  it("hides internal errors from the client and keeps their text out of the log", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const broken: Db = { query: () => Promise.reject(new Error("secret: Erika Muster")) };
    const res = await createApp({ db: broken, authenticate: signedIn })(request("GET", "/api/tree"));
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain("Erika");
    expect(log).toHaveBeenCalledOnce();
    expect(JSON.stringify(log.mock.calls)).not.toContain("Erika");
    log.mockRestore();
  });
});
