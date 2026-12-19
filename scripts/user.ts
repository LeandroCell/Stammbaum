import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { createNeonDb } from "../server/db.js";
import { createUser, MIN_PASSWORD_LENGTH, setLocked, setPassword } from "../server/users.js";

const USAGE = "Aufruf: npm run user <add|password|lock|unlock> <Name>";

const [command, name] = process.argv.slice(2);
if (!name) throw new Error(USAGE);
const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL fehlt. Bitte in .env.local eintragen.");
const db = createNeonDb(url);

switch (command) {
  case "add":
    await createUser(db, name, await askPassword());
    break;
  case "password":
    await setPassword(db, name, await askPassword());
    break;
  case "lock":
  case "unlock":
    await setLocked(db, name, command === "lock");
    break;
  default:
    throw new Error(USAGE);
}
console.log("Erledigt.");

// Typed without echo and never an argument, so it stays out of the shell history.
async function askPassword(): Promise<string> {
  const silent = new Writable({ write: (_chunk, _encoding, done) => done() });
  const input = createInterface({ input: process.stdin, output: silent, terminal: process.stdin.isTTY });
  process.stdout.write(`Passwort (mindestens ${MIN_PASSWORD_LENGTH} Zeichen, Eingabe bleibt unsichtbar): `);
  const password = await input.question("");
  process.stdout.write("\nPasswort wiederholen: ");
  const repeated = await input.question("");
  process.stdout.write("\n");
  input.close();
  if (password !== repeated) throw new Error("Die Passwörter stimmen nicht überein.");
  return password;
}
