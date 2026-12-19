import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import type { Db } from "./db.js";

// Starting the engine takes half a second, so each process shares one.
let engine: Promise<PGlite> | undefined;

// A real Postgres inside Node, emptied on every call (an earlier Db from
// this process sees the reset too). For tests and local development only.
export async function createTestDb(): Promise<Db> {
  engine ??= PGlite.create();
  const pg = await engine;
  await pg.exec("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
  await pg.exec(await readFile(new URL("../db/schema.sql", import.meta.url), "utf8"));
  return { query: async <T>(sql: string, params?: unknown[]) => (await pg.query<T>(sql, params)).rows };
}
