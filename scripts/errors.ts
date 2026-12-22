import { createNeonDb } from "../server/db.js";
import { listErrors } from "../server/errorLog.js";

// npm run errors: the last 50 errors of the real app, newest first.
const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL fehlt. Bitte in .env.local eintragen.");

const errors = await listErrors(createNeonDb(url));
if (errors.length === 0) console.log("Keine Fehler in den letzten 90 Tagen.");
for (const { at, source, place, name, code, requestId } of errors) {
  const kind = [name, code].filter(Boolean).join(" ");
  const parts = [new Date(at).toLocaleString("de-DE"), source === "server" ? "Server" : "Browser", place, kind, requestId];
  console.log(parts.filter(Boolean).join("  "));
}
