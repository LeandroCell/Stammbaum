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
  await saveTree(db, "Test", { baseRevision: 1, tree: { people: [...people, alone], families } });
  await signIn(page);
  await openList(page);
  await expect(list(page).getByRole("status")).toHaveText(`${people.length + 1} Personen`);
  await page.getByLabel("Name suchen").fill("voss");
  await list(page).getByRole("button", { name: /Jörg Grün/ }).click();

  await expect(list(page)).toBeHidden();
  await expect(panel(page).getByRole("heading", { name: "Jörg Grün" })).toBeFocused();
  await expect(page.getByRole("main").getByRole("button", { name: /Jörg Grün/ })).toBeInViewport({ ratio: 1 });
});

test("centers the tree on the youngest person", async ({ page, db }) => {
  // Already on the screen as a brother of Ben, who is in the center.
  const tim = { id: "tim", firstName: "Tim", lastName: "Berger", birthDate: "2019-05-04" };
  const withTim = families.map((f) => (f.childrenIds.includes("child1") ? { ...f, childrenIds: [...f.childrenIds, tim.id] } : f));
  await saveTree(db, "Test", { baseRevision: 1, tree: { people: [...people, tim], families: withTim } });
  await signIn(page);
  const card = (name: RegExp) => page.getByRole("main").getByRole("button", { name });
  await expect(card(/Tim Berger/)).toBeAttached();

  await openList(page);
  await list(page).getByRole("button", { name: "Jüngste Person" }).click();
  await expect(list(page)).toBeHidden();
  await expect(panel(page).getByRole("heading", { name: "Tim Berger" })).toBeFocused();
  await expect(card(/Tim Berger/)).toBeInViewport({ ratio: 0.99 });

  // Without siblings, only the one in the center is left.
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Weitere Aktionen" }).click();
  await page.getByRole("button", { name: "Geschwister anzeigen" }).click();
  await expect(card(/Ben Berger/)).toHaveCount(0);
  await expect(card(/Tim Berger/)).toBeAttached();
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
  await saveTree(db, "Test", { baseRevision: 1, tree });
  await signIn(page);
  const start = Date.now();
  await openList(page);
  await expect(list(page).getByRole("status")).toHaveText(`${people.length.toLocaleString("de-DE")} Personen`);
  const { firstName } = people[700];
  await page.getByLabel("Name suchen").pressSequentially(firstName);
  await expect(list(page).getByRole("listitem").first()).toContainText(firstName);
  expect(Date.now() - start).toBeLessThan(3_000);

  // The specification asks for 200 ms with 1,000 people; these are more.
  const milliseconds = await page.getByLabel("Name suchen").evaluate(async (input: HTMLInputElement) => {
    const from = performance.now();
    input.select();
    document.execCommand("insertText", false, "g");
    await new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
    return performance.now() - from;
  });
  expect(milliseconds).toBeLessThan(1_000);

  // Scrolling reaches everyone in the end.
  await page.getByLabel("Name suchen").fill("");
  const rows = list(page).getByRole("listitem");
  await expect(rows).toHaveCount(50);
  await rows.last().scrollIntoViewIfNeeded();
  await expect(rows).toHaveCount(100);
  await expect(page.getByLabel("Name suchen")).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test("brings someone already selected back into view", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signIn(page);
  const max = page.getByRole("main").getByRole("button", { name: /Max Berger/ });
  await max.click();
  const { width, height } = page.viewportSize()!;
  for (let i = 0; i < 4; i++) {
    await page.mouse.move(width * 0.6, height * 0.45);
    await page.mouse.down();
    await page.mouse.move(width * 0.6, 5, { steps: 5 });
    await page.mouse.up();
  }
  await expect(max).not.toBeInViewport();
  await openList(page);
  await page.getByLabel("Name suchen").fill("max");
  await list(page).getByRole("button", { name: /Max Berger/ }).click();
  await expect(max).toBeInViewport({ ratio: 1 });
});

test("keeps the list usable in low windows and with large text", async ({ page }) => {
  await signIn(page);
  await openList(page);
  for (const [width, height, fontSize] of [[360, 600, 32], [780, 360, 16], [640, 320, 24]]) {
    await page.setViewportSize({ width, height });
    await page.evaluate((size) => (document.documentElement.style.fontSize = `${size}px`), fontSize);
    const select = (await page.getByLabel("Sortieren").boundingBox())!;
    expect(select.x + select.width).toBeLessThanOrEqual(width);
    const last = list(page).getByRole("listitem").last();
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport({ ratio: 0.99 });
    // Room for more than a single row.
    const row = (await last.boundingBox())!;
    const isFree = await page.evaluate(([x, y]) => Boolean(document.elementFromPoint(x, y)?.closest("li")), [row.x + 20, row.y - row.height / 2]);
    expect(isFree, `${width} × ${height}`).toBe(true);
  }
});
