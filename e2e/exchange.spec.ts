import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { loadTree, saveTree } from "../server/tree.js";
import { people } from "../src/data/sampleData.js";
import { chooseAction, expect, signIn, test } from "./fixtures.js";

const gedcom = {
  name: "familie.ged",
  mimeType: "text/plain",
  // "Müller" as Windows programs used to save it.
  buffer: Buffer.from("0 HEAD\n1 CHAR ANSI\n0 @I1@ INDI\n1 NAME Eva /M\xfcller/\n1 BIRT\n2 DATE ABT 1890\n0 TRLR", "latin1"),
};
const card = (page: Page, name: RegExp) => page.getByRole("main").getByRole("button", { name });
const dialog = (page: Page) => page.getByRole("alertdialog");
const chooseFile = (page: Page) => page.locator("input[type=file]").setInputFiles(gedcom);

async function expectAccessible(page: Page) {
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))));
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect(violations.map(({ id }) => id)).toEqual([]);
}

test("shows what an import would do before replacing the tree", async ({ page, db }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signIn(page);
  await expect(card(page, /Ben Berger/)).toBeVisible();
  await chooseFile(page);
  await expect(dialog(page)).toContainText("1 Person");
  await expect(dialog(page)).toContainText(`mit ${people.length} Personen`);
  await expectAccessible(page);
  await page.getByRole("button", { name: "Abbrechen" }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(card(page, /Ben Berger/)).toBeVisible();
  expect((await loadTree(db)).revision).toBe(1);

  await chooseFile(page);
  await page.getByRole("button", { name: "Stammbaum ersetzen" }).click();
  await expect(card(page, /Eva Müller um 1890/)).toBeVisible();
  await expect(page.getByText("Gespeichert", { exact: true })).toBeVisible();
  await page.reload();
  await expect(card(page, /Eva Müller/)).toBeVisible();
});

test("brings an exported tree back", async ({ page, db }) => {
  await signIn(page);
  const download = page.waitForEvent("download");
  await chooseAction(page, "GEDCOM exportieren");
  const buffer = await readFile(await (await download).path());
  await page.locator("input[type=file]").setInputFiles({ name: "zurück.ged", mimeType: "text/plain", buffer });
  await page.getByRole("button", { name: "Stammbaum ersetzen" }).click();
  await expect.poll(async () => (await loadTree(db)).revision).toBe(2);
  expect((await loadTree(db)).tree.people.some(({ id }) => people.some((old) => old.id === id))).toBe(false);
  await card(page, /Max Berger/).click();
  const panel = page.getByRole("complementary", { name: "Person" });
  await expect(panel.getByRole("button", { name: /Anna Berger.*geb\. Vogel/ })).toBeAttached();
});

test("starts from an empty tree", async ({ page, db }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await saveTree(db, "Test", { baseRevision: 1, tree: { people: [], families: [] } });
  await signIn(page);
  await expect(page.getByRole("button", { name: "Erste Person anlegen" })).toBeInViewport();
  await expectAccessible(page);
  await chooseFile(page);
  await dialog(page).getByRole("button", { name: "Importieren" }).click();
  await expect(card(page, /Eva Müller/)).toBeVisible();
});
