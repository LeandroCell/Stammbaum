// @vitest-environment node
import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "./db.js";
import { type Call, cookieOf, createTestClient } from "./testClient.js";
import { createTestDb } from "./testDb.js";
import { createUser, setLocked, setPassword } from "./users.js";

const PASSWORD = "drei-kleine-Birken";
let db: Db;
let call: Call;

const signIn = (name: string, password: string, options: Parameters<Call>[2] = {}) =>
  call("POST", "/api/session", { ...options, body: { name, password } });

const sessionOf = async (response: Promise<Response>) => cookieOf((await response).headers.get("Set-Cookie"));
const statusWith = async (cookie: string) => (await call("GET", "/api/tree", { cookie })).status;

beforeEach(async () => {
  db = await createTestDb();
  call = createTestClient(db);
  await createUser(db, "Leandro", PASSWORD);
});

describe("signing in", () => {
  it("opens a session with a cookie scripts and other sites can't use", async () => {
    const res = await signIn("leandro ", PASSWORD);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ name: "Leandro" });
    const cookie = res.headers.get("Set-Cookie")!;
    for (const part of ["__Host-session=", "HttpOnly", "Secure", "SameSite=Strict", "Path=/"]) {
      expect(cookie).toContain(part);
    }
    expect(await statusWith(cookieOf(res.headers.get("Set-Cookie")))).toBe(200);
  });

  it("answers a wrong password and an unknown name identically", async () => {
    const wrong = await signIn("Leandro", "falsches Passwort");
    const unknown = await signIn("Niemand", "falsches Passwort");
    expect([wrong.status, unknown.status]).toEqual([401, 401]);
    expect(await wrong.text()).toBe(await unknown.text());
    expect(wrong.headers.get("Set-Cookie")).toBeNull();
  });

  it.each([{}, { name: "Leandro\0", password: PASSWORD }, { name: "Leandro" }, { name: 1, password: {} }, { name: "Leandro", password: "x".repeat(5000) }])(
    "rejects malformed input %#",
    async (body) => {
      expect((await call("POST", "/api/session", { body })).status).toBe(400);
    }
  );

  it("stores neither password nor token", async () => {
    const token = (await sessionOf(signIn("Leandro", PASSWORD))).split("=")[1];
    const dump = JSON.stringify([await db.query("SELECT * FROM users"), await db.query("SELECT * FROM sessions")]);
    expect(dump).not.toContain(PASSWORD);
    expect(dump).not.toContain(token);
  });
});

describe("ending sessions", () => {
  it("signs out on the server, not just in the browser", async () => {
    const cookie = await sessionOf(signIn("Leandro", PASSWORD));
    const res = await call("DELETE", "/api/session", { cookie });
    expect(res.status).toBe(200);
    expect(res.headers.get("Set-Cookie")).toContain("Max-Age=0");
    expect(await statusWith(cookie)).toBe(401);
  });

  it("expires", async () => {
    const cookie = await sessionOf(signIn("Leandro", PASSWORD));
    await db.query("UPDATE sessions SET expires_at = now() - interval '1 second'");
    expect(await statusWith(cookie)).toBe(401);
  });

  it("ends at once when the account is locked, and only for that account", async () => {
    await createUser(db, "Tim", PASSWORD);
    const leandro = await sessionOf(signIn("Leandro", PASSWORD));
    const tim = await sessionOf(signIn("Tim", PASSWORD));
    await setLocked(db, "Tim", true);
    expect(await statusWith(tim)).toBe(401);
    expect((await signIn("Tim", PASSWORD)).status).toBe(401);
    expect(await statusWith(leandro)).toBe(200);

    await setLocked(db, "Tim", false);
    expect(await statusWith(tim)).toBe(401);
    expect((await signIn("Tim", PASSWORD)).status).toBe(200);
  });

  it("ends everywhere when the password is reset by script", async () => {
    const cookie = await sessionOf(signIn("Leandro", PASSWORD));
    await setPassword(db, "Leandro", "vier-grosse-Birken");
    expect(await statusWith(cookie)).toBe(401);
    expect((await signIn("Leandro", "vier-grosse-Birken")).status).toBe(200);
  });

  it("can't be kept alive by signing in with the old password during the change", async () => {
    // Holds back the new session until the password has been changed.
    let passwordChanged = () => {};
    const change = new Promise<void>((resolve) => (passwordChanged = resolve));
    const slow: Db = {
      query: async (sql, params) => {
        if (sql.includes("INSERT INTO sessions")) await change;
        return db.query(sql, params);
      },
    };
    const response = createTestClient(slow)("POST", "/api/session", { body: { name: "Leandro", password: PASSWORD } });
    await setPassword(db, "Leandro", "vier-grosse-Birken");
    passwordChanged();
    const setCookie = (await response).headers.get("Set-Cookie");
    if (setCookie) expect(await statusWith(cookieOf(setCookie))).toBe(401);
  });

  it("stay closed for a locked account even if one were left over", async () => {
    const cookie = await sessionOf(signIn("Leandro", PASSWORD));
    await db.query("UPDATE users SET is_locked = true");
    expect(await statusWith(cookie)).toBe(401);
  });

  it.each(["", "__Host-session=", "__Host-session=%E0%A4%A", "__Host-session=abc; __Host-session=def"])(
    "survives the odd cookie %j",
    async (cookie) => {
      expect((await call("GET", "/api/tree", { cookie })).status).toBe(401);
    }
  );
});

describe("requests from other sites", () => {
  it.each([["https://evil.test"], ["null"], ["https://stammbaum.test.evil.test"], [null]])(
    "refuses changes with origin %s",
    async (origin) => {
      const cookie = await sessionOf(signIn("Leandro", PASSWORD));
      const body = { baseRevision: 0, tree: { people: [], families: [] } };
      expect((await call("PUT", "/api/tree", { cookie, origin, body })).status).toBe(403);
      expect((await signIn("Leandro", PASSWORD, { origin })).status).toBe(403);
      expect((await call("DELETE", "/api/session", { cookie, origin })).status).toBe(403);
      expect(await statusWith(cookie)).toBe(200);
    }
  );
});
