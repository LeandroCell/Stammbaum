import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { test as base } from "@playwright/test";
import { preview } from "vite";
import { families, people } from "../src/data/sampleData.js";
import type { Db } from "../server/db.js";
import { startLocalServer } from "../server/nodeServer.js";
import { createTestDb } from "../server/testDb.js";
import { saveTree } from "../server/tree.js";

// Every test gets its own database and server, so tests can run in parallel
// and change data freely. The frontend is the production build in dist/.
export const test = base.extend<{ db: Db }>({
  db: async ({}, use) => {
    const db = await createTestDb();
    await saveTree(db, { baseRevision: 0, tree: { people, families } });
    await use(db);
  },
  baseURL: async ({ db }, use) => {
    const frontend = await preview({ preview: { port: 0, host: "127.0.0.1" } });
    const server = await startLocalServer(db, frontend.middlewares);
    await use(`http://127.0.0.1:${(server.address() as AddressInfo).port}`);
    server.closeAllConnections();
    server.close();
    await once(server, "close");
    await frontend.close();
  },
});

export { expect } from "@playwright/test";
