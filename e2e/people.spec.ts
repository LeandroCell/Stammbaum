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

test("lists and searches thousands of people quickly", async ({ page, db }) => {
  let generations = 5;
  let tree = buildDynasty(generations);
  while (tree.people.length < 1000) tree = buildDynasty(++generations);
  const { people } = tree;
  await saveTree(db, { baseRevision: 1, tree });
  await signIn(page);
  const start = Date.now();
  await openList(page);
  await expect(list(page).getByRole("status")).toHaveText(`${people.length.toLocaleString("de-DE")} Personen`);
  const { firstName } = people[700];
  await page.getByLabel("Name suchen").pressSequentially(firstName);
  await expect(list(page).getByRole("listitem").first()).toContainText(firstName);
  expect(Date.now() - start).toBeLessThan(3_000);

  // Scrolling reaches everyone in the end.
  await page.getByLabel("Name suchen").fill("");
  const rows = list(page).getByRole("listitem");
  await expect(rows).toHaveCount(100);
  await rows.last().scrollIntoViewIfNeeded();
  await expect(rows).toHaveCount(200);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});
