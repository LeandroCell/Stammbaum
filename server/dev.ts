import { createServer } from "vite";
import { families, people } from "../src/data/sampleData.js";
import { startLocalServer } from "./nodeServer.js";
import { createTestDb } from "./testDb.js";
import { createTestUser, testUser } from "./testUser.js";
import { saveTree } from "./tree.js";

// npm run dev:full: frontend with hot reload plus the real server code on a
// throwaway database. Restarting starts over with the sample family.
const db = await createTestDb();
await saveTree(db, testUser.name, { baseRevision: 0, tree: { people, families } });
await createTestUser(db);
const vite = await createServer({ server: { middlewareMode: true } });
await startLocalServer(db, vite.middlewares, 5174);
console.log(`Bereit: http://127.0.0.1:5174 (Name: ${testUser.name}, Passwort: ${testUser.password})`);
