import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { loadTree, saveTree } from "../server/tree.js";
import { chooseAction, expect, signIn, test } from "./fixtures.js";

const card = (page: Page, name: RegExp) => page.getByRole("main").getByRole("button", { name });
const list = (page: Page) => page.getByRole("dialog", { name: "Ältere Stände" });
const states = (page: Page) => list(page).getByRole("listitem");
const confirmation = (page: Page) => page.getByRole("alertdialog");

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect(violations.map(({ id }) => id)).toEqual([]);
}

test("brings the tree back after an import, photos included", async ({ page, db }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  // A real picture, so that the browser can show it.
  await page.goto("/");
  const jpeg = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [40, 40];
    canvas.getContext("2d")!.fillRect(0, 0, 40, 40);
    return canvas.toDataURL("image/jpeg").split(",")[1];
  });
  const [{ id }] = await db.query<{ id: string }>(
    "INSERT INTO files (type, data, thumb) VALUES ('image/jpeg', decode($1, 'base64'), decode($1, 'base64')) RETURNING id",
    [jpeg]
  );
  const { tree } = await loadTree(db);
  const people = tree.people.map((p) => (p.id === "me" ? { ...p, photos: [{ id: "p", url: `/api/files/${id}` }] } : p));
  const before = { ...tree, people };
  await saveTree(db, "Test", { baseRevision: 1, tree: before });

  await signIn(page);
  await expect(card(page, /Max Berger/)).toBeVisible();
  const gedcom = Buffer.from("0 @I1@ INDI\n1 NAME Eva /Neu/");
  await page.locator("input[type=file]").setInputFiles({ name: "neu.ged", mimeType: "text/plain", buffer: gedcom });
  await expect(confirmation(page)).toContainText("Er wird vorher gesichert");
  await page.getByRole("button", { name: "Stammbaum ersetzen" }).click();
  await expect(card(page, /Eva Neu/)).toBeVisible();
  await expect(page.getByText("Gespeichert", { exact: true })).toBeVisible();

  await chooseAction(page, "Ältere Stände");
  await expect(states(page).first()).toContainText(`Test, ${people.length} Personen`);
  await expectAccessible(page);
  await states(page).first().getByRole("button").click();
  await expect(confirmation(page)).toContainText("ersetzt den jetzigen Stammbaum mit 1 Person,");
  await expectAccessible(page);
  await confirmation(page).getByRole("button", { name: "Wiederherstellen" }).click();
  await expect(list(page)).toBeHidden();

  const photo = card(page, /Max Berger/).locator("img");
  await expect.poll(() => photo.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(40);
  expect((await loadTree(db)).tree).toEqual(before);

  // The import is kept as well.
  await chooseAction(page, "Ältere Stände");
  await expect(states(page).first()).toContainText("Test, 1 Person");
});

test("shows someone else's change instead of restoring over it", async ({ page, db }) => {
  await signIn(page);
  await expect(card(page, /Max Berger/)).toBeVisible();
  const { tree } = await loadTree(db);
  const people = tree.people.map((p) => (p.id === "me" ? { ...p, firstName: "Moritz" } : p));
  await saveTree(db, "Freund", { baseRevision: 1, tree: { ...tree, people } });

  await chooseAction(page, "Ältere Stände");
  await states(page).last().getByRole("button").click();
  await confirmation(page).getByRole("button", { name: "Wiederherstellen" }).click();
  await expect(confirmation(page).getByRole("alert")).toContainText("inzwischen einen neueren Stand");
  expect((await loadTree(db)).revision).toBe(2);

  // Escape closes one after the other and leaves the newer tree.
  await page.keyboard.press("Escape");
  await expect(confirmation(page)).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(list(page)).toBeHidden();
  await expect(card(page, /Moritz Berger/)).toBeVisible();
});

test("deletes all earlier states for good", async ({ page, db }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signIn(page);
  await chooseAction(page, "Ältere Stände");
  await expect(states(page)).toHaveCount(1);
  await list(page).getByRole("button", { name: "Alle älteren Stände löschen" }).click();
  await expectAccessible(page);
  await confirmation(page).getByRole("button", { name: "Endgültig löschen" }).click();
  await expect(list(page)).toContainText("Noch kein Stand gesichert");
  expect(await db.query("SELECT 1 FROM tree_snapshots")).toEqual([]);
  await list(page).getByRole("button", { name: "Schließen" }).click();
  await expect(card(page, /Max Berger/)).toBeVisible();
});

test("keeps the focused state clear of the head and lets large text wrap", async ({ page, db }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const { tree } = await loadTree(db);
  for (let i = 1; i < 25; i++) await saveTree(db, "Test", { baseRevision: i, tree, replacesTree: true });
  await signIn(page);
  await chooseAction(page, "Ältere Stände");
  await expect(states(page)).toHaveCount(25);

  await list(page).getByRole("button", { name: "Alle älteren Stände löschen" }).focus();
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press("Shift+Tab");
    const isClear = () =>
      page.evaluate(() => {
        const { left, top } = document.activeElement!.getBoundingClientRect();
        return document.activeElement!.contains(document.elementFromPoint(left + 20, top + 2));
      });
    // Scrolling there may take a moment.
    await expect.poll(isClear).toBe(true);
  }

  // Spaced out as well, because fonts differ in width between computers.
  await page.evaluate(() => Object.assign(document.documentElement.style, { fontSize: "200%", letterSpacing: "0.12em" }));
  const overflow = (dialog: HTMLElement) => dialog.scrollWidth - dialog.clientWidth;
  expect(await list(page).evaluate(overflow)).toBe(0);
  await states(page).first().getByRole("button").click();
  expect(await confirmation(page).evaluate(overflow)).toBe(0);
});
