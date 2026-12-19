import type { Page } from "@playwright/test";
import { saveTree } from "../server/tree.js";
import { families, people } from "../src/data/sampleData.js";
import { buildDynasty } from "../src/layout/largeTree.fixture.js";
import { expect, signIn, test } from "./fixtures.js";

const panel = (page: Page) => page.getByRole("complementary", { name: "Person" });
const list = (page: Page) => page.getByRole("dialog", { name: "Alle Personen" });
const openList = (page: Page) => page.getByRole("button", { name: "Person suchen" }).click();

test("finds someone no line leads to and shows them", async ({ page, db }) => {
  const alone = { id: "allein", firstName: "Jörg", lastName: "Grün", birthName: "Voß" };
  await saveTree(db, { baseRevision: 1, tree: { people: [...people, alone], families } });
  await signIn(page);
  await openList(page);
  await expect(list(page).getByRole("status")).toHaveText(`${people.length + 1} Personen`);
  await page.getByLabel("Name suchen").fill("voss");
  await list(page).getByRole("button", { name: /Jörg Grün/ }).click();

  await expect(list(page)).toBeHidden();
  await expect(panel(page).getByRole("heading", { name: "Jörg Grün" })).toBeFocused();
  await expect(page.getByRole("main").getByRole("button", { name: /Jörg Grün/ })).toBeInViewport({ ratio: 1 });
});

test("walks from person to person through the panel", async ({ page }) => {
  await signIn(page);
  await page.getByRole("main").getByRole("button", { name: /Max Berger/ }).click();
  await panel(page).getByRole("button", { name: /Thomas Berger/ }).click();
  await expect(panel(page).getByRole("heading", { name: "Thomas Berger" })).toBeFocused();
  await expect(panel(page).getByRole("button", { name: /Max Berger/ })).toBeAttached();
});

test("searches 1,000 people while typing", async ({ page, db }) => {
  let generations = 5;
  let dynasty = buildDynasty(generations);
  while (dynasty.people.length < 1000) dynasty = buildDynasty(++generations);
  await saveTree(db, { baseRevision: 1, tree: dynasty });
  await signIn(page);
  await openList(page);
  await expect(list(page).getByRole("status")).toHaveText(`${dynasty.people.length.toLocaleString("de-DE")} Personen`);
  const name = dynasty.people[Math.floor(dynasty.people.length * 0.7)];
  const start = Date.now();
  await page.getByLabel("Name suchen").pressSequentially(`${name.firstName} ${name.lastName}`);
  await expect(list(page).getByRole("button", { name: new RegExp(`${name.firstName} ${name.lastName}`) }).first()).toBeVisible();
  expect(Date.now() - start).toBeLessThan(3_000);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});
