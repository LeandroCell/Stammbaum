// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Db } from "./db.js";
import { listErrors } from "./errorLog.js";
import { createSignedInClient, createTestClient } from "./testClient.js";
import { createTestDb } from "./testDb.js";

// Everything about the family that a request can carry.
const secrets = ["Erika", "Mustermann", "Musterdorf", "geheimes-passwort", "Taufschein"];
const erika = { id: "Erika-1", firstName: "Erika", lastName: "Mustermann", birthPlace: "Musterdorf" };
const tree = { people: [erika], families: [] };

describe("error log", () => {
  let db: Db;
  let output: unknown[][];
  beforeEach(async () => {
    db = await createTestDb();
    output = [];
    for (const method of ["log", "info", "warn", "error", "debug"] as const) {
      vi.spyOn(console, method).mockImplementation((...args) => void output.push(args));
    }
  });
  afterEach(() => vi.restoreAllMocks());

  // The database fails the way Postgres does: quoting what it was given.
  function failingOn(pattern: RegExp): Db {
    return {
      query: (sql, params) =>
        pattern.test(sql) && !sql.includes("error_log")
          ? Promise.reject(
              Object.assign(new Error(`invalid value "Erika Mustermann, Musterdorf" ${JSON.stringify(params)}`), {
                name: "NeonDbError",
                code: "22P02",
                detail: "Key (name)=(Erika)",
              })
            )
          : db.query(sql, params),
    };
  }

  function uploadOf(name: string): FormData {
    const form = new FormData();
    form.set("file", new File(["%PDF-1.7 Taufschein von Erika Mustermann"], name, { type: "application/pdf" }));
    return form;
  }

  it("contains no name and nothing else about the family, whatever fails", async () => {
    const isAccess = /FROM sessions JOIN users/;
    const broken = failingOn(/tree_state|tree_snapshots|INTO files|FROM files|login_attempts/);
    const signedIn = await createSignedInClient(broken, "Erika Mustermann");
    const requests: [string, string, unknown?][] = [
      ["GET", "/api/tree"],
      ["PUT", "/api/tree", { baseRevision: 0, tree }],
      ["GET", "/api/files/3f2b8c1e-5a77-4c0e-9d55-0123456789ab?name=Erika"],
      ["POST", "/api/files", uploadOf("Taufschein Erika.pdf")],
      ["GET", "/api/snapshots"],
      ["DELETE", "/api/snapshots"],
      ["POST", "/api/restorations", { snapshotId: 1, baseRevision: 0 }],
      ["PUT", "/api/password", { currentPassword: "geheimes-passwort", newPassword: "geheimes-passwort2" }],
      ["POST", "/api/session", { name: "Erika Mustermann", password: "geheimes-passwort" }],
    ];
    for (const [method, path, body] of requests) {
      expect((await signedIn(method, path, { body })).status, `${method} ${path}`).toBe(500);
    }
    // Before the session is known, any address at all can get here.
    const unknown = await createTestClient(failingOn(isAccess))("GET", "/api/Erika%20Mustermann?ort=Musterdorf", {
      cookie: "__Host-session=x",
    });
    expect(unknown.status).toBe(500);

    const stored = await db.query("SELECT * FROM error_log");
    expect(stored).toHaveLength(requests.length + 1);
    expect(output).toHaveLength(requests.length + 1);
    const log = JSON.stringify([stored, output]);
    for (const secret of secrets) expect(log).not.toContain(secret);
  });

  it("says when, where and what kind, under the number the user was shown", async () => {
    const call = await createSignedInClient(failingOn(/tree_state/));
    const { error } = await (await call("GET", "/api/tree")).json();
    const [entry] = await listErrors(db);
    expect(entry).toEqual({
      at: expect.any(Date),
      source: "server",
      requestId: expect.any(String),
      place: "GET /api/tree",
      name: "NeonDbError",
      code: "22P02",
    });
    expect(error.message).toContain(entry.requestId);
    expect(JSON.parse(output[0][0] as string)).toMatchObject({ requestId: entry.requestId, place: "GET /api/tree" });
  });

  it("still answers and prints the error when it can't be stored", async () => {
    const broken: Db = { query: () => Promise.reject(new Error("Erika")) };
    const res = await createTestClient(broken)("GET", "/api/health");
    expect(res.status).toBe(500);
    expect(output).toHaveLength(1);
  });

  it("takes reports from the browser, but only their kind and place", async () => {
    const call = await createSignedInClient(db);
    const report = (body: unknown) => call("POST", "/api/errors", { body });
    expect((await report({ name: "TypeError", place: "index-BMY0ytJK.js:12:3456" })).status).toBe(200);
    expect((await report({ name: "Erika", place: "Mustermann.js:1:2", message: "Musterdorf" })).status).toBe(200);
    expect((await report({ name: 5 })).status).toBe(200);
    expect(await listErrors(db)).toMatchObject([
      { source: "browser", name: "unknown", place: null },
      { source: "browser", name: "unknown", place: null },
      { source: "browser", name: "TypeError", place: "index-BMY0ytJK.js:12:3456", code: null },
    ]);
  });

  it("takes no reports from strangers", async () => {
    expect((await createTestClient(db)("POST", "/api/errors", { body: { name: "TypeError" } })).status).toBe(401);
    expect(await listErrors(db)).toEqual([]);
  });

  it("can't be filled by strangers with text Postgres refuses", async () => {
    const call = createTestClient(db);
    for (const name of ["\ud800", "x\udfffy", "a\u0000"]) {
      expect((await call("POST", "/api/session", { body: { name, password: "x" } })).status).toBe(400);
    }
    expect((await call("POST", "/api/session", { body: { name: "\\u0000 😀", password: "x" } })).status).toBe(401);
    expect(await listErrors(db)).toEqual([]);
  });

  it("forgets old entries when looked at, even without a new error", async () => {
    await db.query("INSERT INTO error_log (source, name, occurred_at) VALUES ('server', 'OldError', now() - interval '91 days')");
    expect(await listErrors(db)).toEqual([]);
    expect(await db.query("SELECT * FROM error_log")).toEqual([]);
  });

  it("forgets entries after 90 days and keeps at most 500", async () => {
    await db.query("INSERT INTO error_log (source, name, occurred_at) VALUES ('server', 'OldError', now() - interval '91 days')");
    await db.query("INSERT INTO error_log (source, name) SELECT 'server', 'Error' FROM generate_series(1, 600)");
    const call = await createSignedInClient(db);
    await call("POST", "/api/errors", { body: { name: "RangeError" } });
    const [{ count, old }] = await db.query<{ count: number; old: number }>(
      "SELECT count(*)::int AS count, count(*) FILTER (WHERE name = 'OldError')::int AS old FROM error_log"
    );
    expect({ count, old }).toEqual({ count: 500, old: 0 });
    expect((await listErrors(db))[0].name).toBe("RangeError");
  });
});
