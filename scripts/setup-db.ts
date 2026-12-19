import { readFile } from "node:fs/promises";
import { createNeonDb } from "../server/db.js";

// Neon runs one statement per request. No statement in schema.sql contains
// a semicolon of its own.
const schema = await readFile(new URL("../db/schema.sql", import.meta.url), "utf8");
const statements = schema
  .replace(/^\s*--.*$/gm, "")
  .split(";")
  .map((statement) => statement.trim())
  .filter(Boolean);

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL fehlt. Bitte in .env.local eintragen.");
const db = createNeonDb(url);
for (const statement of statements) await db.query(statement);
console.log(`Datenbank eingerichtet (${statements.length} Anweisungen).`);
