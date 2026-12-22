import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { type Page, test as base } from "@playwright/test";
import { preview } from "vite";
import { families, people } from "../src/data/sampleData.js";
import type { Db } from "../server/db.js";
import { startLocalServer } from "../server/nodeServer.js";
import { createTestDb } from "../server/testDb.js";
import { createTestUser, testUser } from "../server/testUser.js";
import { saveTree } from "../server/tree.js";
import vercelConfig from "../vercel.json" with { type: "json" };

// Every test gets its own database and server, so tests can run in parallel
// and change data freely. The frontend is the production build in dist/.
export const test = base.extend<{ db: Db }>({
  db: async ({}, use) => {
    const db = await createTestDb();
    await saveTree(db, testUser.name, { baseRevision: 0, tree: { people, families } });
    await createTestUser(db);
    await use(db);
  },
  baseURL: async ({ db }, use) => {
    const frontend = await preview({ preview: { port: 0, host: "127.0.0.1" } });
    const server = await startLocalServer(db, (req, res) => {
      // The same headers as online, so a page that violates them fails here.
      for (const { key, value } of vercelConfig.headers[0].headers) res.setHeader(key, value);
      frontend.middlewares(req, res);
    });
    await use(`http://127.0.0.1:${(server.address() as AddressInfo).port}`);
    server.closeAllConnections();
    server.close();
    await once(server, "close");
    await frontend.close();
  },
});

export async function signIn(page: Page, password = testUser.password) {
  await page.goto("/");
  await page.getByLabel("Name").fill(testUser.name);
  await page.getByLabel("Passwort").fill(password);
  await page.getByRole("button", { name: "Anmelden" }).click();
}

// Runs an action from the menu in the bar.
export async function chooseAction(page: Page, name: string) {
  await page.getByRole("button", { name: "Weitere Aktionen" }).click();
  await page.getByRole("group", { name: "Weitere Aktionen" }).getByRole("button", { name }).click();
}

export async function openLook(page: Page) {
  await chooseAction(page, "Aussehen");
}

export { expect } from "@playwright/test";
