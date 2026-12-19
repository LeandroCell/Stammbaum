// @vitest-environment node
import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "./db.js";
import { type Call, cookieOf, createTestClient } from "./testClient.js";
import { createTestDb } from "./testDb.js";
import { createUser } from "./users.js";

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

describe("changing the own password", () => {
  const next = "fuenf-alte-Buchen";
  const change = (cookie: string, currentPassword: string, newPassword: string) =>
    call("PUT", "/api/password", { cookie, body: { currentPassword, newPassword } });

  it("keeps this session and ends all others", async () => {
    const here = await sessionOf(signIn("Leandro", PASSWORD));
    const elsewhere = await sessionOf(signIn("Leandro", PASSWORD));
    expect((await change(here, PASSWORD, next)).status).toBe(200);
    expect(await statusWith(here)).toBe(200);
    expect(await statusWith(elsewhere)).toBe(401);
    expect((await signIn("Leandro", PASSWORD)).status).toBe(401);
    expect((await signIn("Leandro", next)).status).toBe(200);
  });

  it("needs the current password and limits guessing it", async () => {
    const cookie = await sessionOf(signIn("Leandro", PASSWORD));
    for (let i = 0; i < 5; i++) expect((await change(cookie, "falsch", next)).status).toBe(422);
    expect((await change(cookie, PASSWORD, next)).status).toBe(429);
  });

  it("rejects short passwords", async () => {
    const cookie = await sessionOf(signIn("Leandro", PASSWORD));
    expect((await change(cookie, PASSWORD, "5zeic")).status).toBe(422);
    await expect(createUser(db, "Neu", "5zeic")).rejects.toThrow("6 Zeichen");
    expect((await change(cookie, PASSWORD, "6zeich")).status).toBe(200);
  });
});
