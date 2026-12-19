// @vitest-environment node
import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "./db.js";
import { type Call, createTestClient } from "./testClient.js";
import { createTestDb } from "./testDb.js";
import { createUser } from "./users.js";

const PASSWORD = "drei-kleine-Birken";
let db: Db;
let call: Call;

const signIn = (name: string, password: string, options: Parameters<Call>[2] = {}) =>
  call("POST", "/api/session", { ...options, body: { name, password } });

// All at once, because checking a password is slow on purpose.
async function fail(times: number, attempt: (i: number) => Promise<Response>) {
  const responses = await Promise.all(Array.from({ length: times }, (_, i) => attempt(i)));
  expect(responses.map((res) => res.status)).toEqual(Array(times).fill(401));
}

beforeEach(async () => {
  db = await createTestDb();
  call = createTestClient(db);
  await createUser(db, "Leandro", PASSWORD);
});

describe("guessing passwords", () => {
  it("blocks after five failures, even for the right password, without affecting other networks", async () => {
    for (let i = 0; i < 5; i++) expect((await signIn("Leandro", `falsch-${i}`)).status).toBe(401);
    const blocked = await signIn("Leandro", PASSWORD);
    expect(blocked.status).toBe(429);
    expect((await blocked.json()).error.code).toBe("TOO_MANY_ATTEMPTS");
    expect((await signIn("Leandro", PASSWORD, { network: "198.51.100.7" })).status).toBe(200);
  });

  it("can't be outrun with simultaneous requests", async () => {
    const responses = await Promise.all(Array.from({ length: 12 }, (_, i) => signIn("Leandro", `falsch-${i}`)));
    expect(responses.filter((res) => res.status === 401).length).toBeLessThanOrEqual(5);
  });

  it("limits one network across many names", async () => {
    await fail(20, (i) => signIn(`name-${i}`, "falsch"));
    expect((await signIn("Leandro", PASSWORD)).status).toBe(429);
  });

  it("treats a whole IPv6 network as one", async () => {
    await fail(5, (i) => signIn("Leandro", "falsch", { network: `2001:db8:1:2::${i + 1}` }));
    expect((await signIn("Leandro", PASSWORD, { network: "2001:db8:1:2:ffff::9" })).status).toBe(429);
    expect((await signIn("Leandro", PASSWORD, { network: "2001:db8:1:3::1" })).status).toBe(200);
  });

  it("opens again after 15 minutes, and attempts while blocked don't extend that", async () => {
    await fail(5, () => signIn("Leandro", "falsch"));
    await db.query("UPDATE login_attempts SET attempted_at = now() - interval '14 minutes'");
    for (let i = 0; i < 6; i++) expect((await signIn("Leandro", PASSWORD)).status).toBe(429);
    await db.query("UPDATE login_attempts SET attempted_at = attempted_at - interval '2 minutes'");
    expect((await signIn("Leandro", PASSWORD)).status).toBe(200);
  });

  it("forgets failures after a successful sign-in", async () => {
    await fail(4, () => signIn("Leandro", "falsch"));
    expect((await signIn("Leandro", PASSWORD)).status).toBe(200);
    await fail(4, () => signIn("Leandro", "falsch"));
  });
});
