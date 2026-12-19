import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";
import type { Db } from "./db.js";

export interface User {
  id: string;
  name: string;
  accessVersion: number;
}

export const MIN_PASSWORD_LENGTH = 12;
export const MAX_PASSWORD_LENGTH = 200;

// OWASP's scrypt setting for 32 MB of memory. Each hash carries its own
// parameters, so they can be raised later without breaking old ones.
const COST = { N: 2 ** 15, r: 8, p: 3 };

function derive(password: string, salt: Buffer, cost: Required<Pick<ScryptOptions, "N" | "r" | "p">>): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const options = { ...cost, maxmem: 256 * cost.N * cost.r };
    scrypt(password.normalize("NFKC"), salt, 32, options, (err, key) => (err ? reject(err) : resolve(key)));
  });
}

async function hashPassword(password: string): Promise<string> {
  if (password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH) {
    throw new Error(`Das Passwort muss ${MIN_PASSWORD_LENGTH} Zeichen bis ${MAX_PASSWORD_LENGTH} Zeichen lang sein.`);
  }
  const salt = randomBytes(16);
  return formatHash(salt, await derive(password, salt, COST));
}

async function matches(password: string, hash: string): Promise<boolean> {
  const [N, r, p, salt, key] = hash.split("$");
  const actual = await derive(password, Buffer.from(salt, "base64"), { N: Number(N), r: Number(r), p: Number(p) });
  return timingSafeEqual(actual, Buffer.from(key, "base64"));
}

const formatHash = (salt: Buffer, key: Buffer) =>
  [COST.N, COST.r, COST.p, salt.toString("base64"), key.toString("base64")].join("$");

// Matches no password, but takes as long to check as a real hash.
const decoyHash = formatHash(randomBytes(16), randomBytes(32));

// Takes the same time whether or not the name exists, so the response
// doesn't reveal which names do.
export async function verifyPassword(db: Db, name: string, password: string): Promise<User | null> {
  const [user] = await db.query<User & { password_hash: string; is_locked: boolean }>(
    `SELECT id, name, access_version AS "accessVersion", password_hash, is_locked
     FROM users WHERE lower(name) = $1`,
    [normalizeName(name)]
  );
  const isRight = await matches(password, user?.password_hash ?? decoyHash);
  return user && isRight && !user.is_locked ? { id: user.id, name: user.name, accessVersion: user.accessVersion } : null;
}

export function normalizeName(name: string): string {
  return name.trim().toLowerCase();
}

export async function createUser(db: Db, name: string, password: string): Promise<void> {
  if (!name.trim()) throw new Error("Der Name fehlt.");
  const created = await db.query(
    `INSERT INTO users (name, password_hash) SELECT $1, $2
     WHERE NOT EXISTS (SELECT 1 FROM users WHERE lower(name) = $3) RETURNING id`,
    [name.trim(), await hashPassword(password), normalizeName(name)]
  );
  if (created.length === 0) throw new Error("Diesen Namen gibt es schon.");
}

// Ends every session of the user except `keepTokenHash`. The new version
// also shuts out a sign-in that is checking the old password right now.
export async function setPassword(db: Db, name: string, password: string, keepTokenHash = ""): Promise<void> {
  await updateAndEndSessions(db, name, "password_hash = $2", await hashPassword(password), keepTokenHash);
}

export async function setLocked(db: Db, name: string, isLocked: boolean): Promise<void> {
  await updateAndEndSessions(db, name, "is_locked = $2", isLocked, "");
}

async function updateAndEndSessions(db: Db, name: string, assignment: string, value: unknown, keepTokenHash: string) {
  const updated = await db.query(
    `WITH updated AS (
       UPDATE users SET ${assignment}, access_version = access_version + 1
       WHERE lower(name) = $1 RETURNING id, access_version
     ),
     kept AS (
       UPDATE sessions SET access_version = updated.access_version FROM updated
       WHERE user_id = updated.id AND token_hash = $3
     ),
     ended AS (DELETE FROM sessions WHERE user_id IN (SELECT id FROM updated) AND token_hash <> $3)
     SELECT id FROM updated`,
    [normalizeName(name), value, keepTokenHash]
  );
  if (updated.length === 0) throw new Error("Diesen Namen gibt es nicht.");
}
