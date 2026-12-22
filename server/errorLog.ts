import type { Db } from "./db.js";

// What is kept about an error. No message: those quote family data.
interface ErrorEntry {
  source: "server" | "browser";
  // The number shown to the user.
  requestId?: string;
  // Method and route, or the spot in the built code.
  place?: string;
  name: unknown;
  code?: unknown;
}

export interface LoggedError {
  at: Date;
  source: string;
  requestId: string | null;
  place: string | null;
  name: string;
  code: string | null;
}

// Whatever doesn't look like the kind of an error could be anything.
const kindOf = (name: unknown) => (typeof name === "string" && /^[A-Za-z]{0,40}Error$/.test(name) ? name : "unknown");
const codeOf = (code: unknown) => (typeof code === "string" && /^[A-Z0-9_]{1,40}$/.test(code) ? code : undefined);

// To the database, because Vercel drops its log after an hour in the free
// plan, and to that log, because the database may be what failed.
export async function logError(db: Db, { source, requestId, place, name, code }: ErrorEntry): Promise<void> {
  const entry = { source, requestId, place, name: kindOf(name), code: codeOf(code) };
  console.error(JSON.stringify({ event: "error", ...entry }));
  try {
    await db.query("INSERT INTO error_log (source, request_id, place, name, code) VALUES ($1, $2, $3, $4, $5)", [
      entry.source,
      entry.requestId ?? null,
      entry.place ?? null,
      entry.name,
      entry.code ?? null,
    ]);
    await removeOldErrors(db);
  } catch {
    // Already printed.
  }
}

const removeOldErrors = (db: Db) =>
  db.query(
    `DELETE FROM error_log WHERE occurred_at < now() - interval '90 days'
     OR id <= (SELECT id FROM error_log ORDER BY id DESC OFFSET 500 LIMIT 1)`
  );

// Only what the app's own bundle can produce, so no text gets in this way.
export async function logBrowserError(db: Db, report: unknown): Promise<void> {
  const { name, place } = (report ?? {}) as Record<string, unknown>;
  const isPlace = typeof place === "string" && /^index-[\w-]{8}\.js:\d{1,7}:\d{1,7}$/.test(place);
  await logError(db, { source: "browser", name, place: isPlace ? place : undefined });
}

// Newest first. Removes old entries too, in case no new error has done so.
export async function listErrors(db: Db): Promise<LoggedError[]> {
  await removeOldErrors(db);
  return db.query<LoggedError>(
    `SELECT occurred_at AS at, source, request_id AS "requestId", place, name, code
     FROM error_log ORDER BY id DESC LIMIT 50`
  );
}
