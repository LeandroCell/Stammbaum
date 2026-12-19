import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";
import { expect, signIn, test } from "./fixtures.js";
import { buildDynasty } from "../src/layout/largeTree.fixture.js";
import { saveTree } from "../server/tree.js";

const card = (page: Page, name: RegExp) => page.getByRole("main").getByRole("button", { name });
const panel = (page: Page) => page.getByRole("complementary", { name: "Person" });
const isPhone = (page: Page) => page.viewportSize()!.width < 768;

async function expectAccessible(page: Page) {
  // Colours in the middle of fading in would be measured wrongly.
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))));
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((n) => n.html).join(" | ")}`)).toEqual([]);
}

for (const colorScheme of ["light", "dark"] as const) {
  test(`has no detectable barriers, ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Anmelden" })).toBeVisible();
    await expectAccessible(page);

    await signIn(page);
    await expect(card(page, /Ben Berger/)).toBeVisible();
    await expectAccessible(page);

    await page.getByRole("button", { name: "Weitere Aktionen" }).click();
    await expectAccessible(page);
    await page.keyboard.press("Escape");

    await card(page, /Ben Berger/).click();
    await expectAccessible(page);
    await page.getByRole("button", { name: "Bearbeiten" }).click();
    await expectAccessible(page);
  });
}

test("keeps the focus in a dialog and returns it afterwards", async ({ page }) => {
  await signIn(page);
  await card(page, /Ben Berger/).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Ben Berger" })).toBeFocused();

  const edit = page.getByRole("button", { name: "Bearbeiten" });
  await edit.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeFocused();
  // Once around the whole form, and no element behind it is reached.
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press("Tab");
    const isOutside = await page.evaluate(
      () => document.activeElement !== document.body && !document.activeElement?.closest("dialog")
    );
    expect(isOutside).toBe(false);
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(edit).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(panel(page)).toBeHidden();
  await expect(card(page, /Ben Berger/)).toBeFocused();
});

test("asks before Escape throws away what was typed", async ({ page }) => {
  await signIn(page);
  await page.getByRole("button", { name: "Neue Person" }).click();
  await page.getByLabel("Vorname").fill("Nina");
  page.once("dialog", (question) => question.dismiss());
  await page.keyboard.press("Escape");
  await expect(page.getByLabel("Vorname")).toHaveValue("Nina");
  page.once("dialog", (question) => question.accept());
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
});

async function box(locator: Locator) {
  return (await locator.boundingBox())!;
}

test("fits the window, with buttons large enough to touch", async ({ page }) => {
  test.skip(!isPhone(page), "phone only");
  await page.emulateMedia({ reducedMotion: "reduce" });
  const { width, height } = page.viewportSize()!;
  async function expectTouchable(scope: Locator) {
    for (const button of await scope.getByRole("button").all()) {
      const { x, y, width: w, height: h } = await box(button);
      const name = await button.evaluate((b) => b.getAttribute("aria-label") ?? b.textContent);
      expect.soft(w, `${name}: width`).toBeGreaterThanOrEqual(44);
      expect.soft(h, `${name}: height`).toBeGreaterThanOrEqual(44);
      expect.soft(x >= 0 && x + w <= width, `${name}: inside the window`).toBe(true);
      expect.soft(y >= 0, `${name}: below the top edge`).toBe(true);
    }
  }
  await signIn(page);
  await expect(card(page, /Ben Berger/)).toBeVisible();
  await expectTouchable(page.getByRole("navigation"));
  await expectTouchable(page.getByRole("group", { name: "Ausschnitt" }));
  await page.getByRole("button", { name: "Weitere Aktionen" }).click();
  await expectTouchable(page.getByRole("group", { name: "Weitere Aktionen" }));
  await page.keyboard.press("Escape");
  await card(page, /Ben Berger/).click();
  await expectTouchable(panel(page));
  // The tapped person stays visible above the sheet.
  const tapped = await box(card(page, /Ben Berger/));
  expect(tapped.y + tapped.height).toBeLessThanOrEqual((await box(panel(page))).y);

  await page.getByRole("button", { name: "Bearbeiten" }).click();
  const save = await box(page.getByRole("button", { name: "Speichern" }));
  expect(save.y + save.height).toBeLessThanOrEqual(height);
  await expectTouchable(page.getByRole("dialog"));
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
});

test("opens and closes the sheet by dragging", async ({ page }) => {
  test.skip(!isPhone(page), "phone only");
  await page.emulateMedia({ reducedMotion: "reduce" });
  const { height } = page.viewportSize()!;
  async function drag(from: number, to: number) {
    await page.mouse.move(150, from);
    await page.mouse.down();
    await page.mouse.move(150, to, { steps: 12 });
    await page.waitForTimeout(120); // resting first makes it no flick
    await page.mouse.up();
  }
  await signIn(page);
  await card(page, /Ben Berger/).click();
  const top = async () => Math.round((await box(panel(page))).y);
  await expect.poll(top).toBe(Math.round(height * 0.54));
  await drag((await top()) + 20, 120);
  await expect.poll(top).toBe(Math.round(height * 0.12));
  await drag((await top()) + 20, height * 0.5);
  await expect.poll(top).toBe(Math.round(height * 0.54));
  // At half height, the last button can still be reached.
  await page.getByRole("button", { name: "Löschen" }).scrollIntoViewIfNeeded();
  const last = await box(page.getByRole("button", { name: "Löschen" }));
  expect(last.y + last.height).toBeLessThanOrEqual(height);
  await drag((await top()) + 20, height - 30);
  await expect(panel(page)).toBeHidden();
});

test("remembers the strength of the glass and obeys the system", async ({ page }) => {
  const bar = page.getByRole("navigation", { name: "Werkzeuge" });
  const look = () =>
    bar.evaluate((element) => {
      const { backgroundColor, backdropFilter } = getComputedStyle(element);
      const alpha = backgroundColor.match(/^rgb\(/) ? 1 : Number(backgroundColor.match(/([\d.]+)\)$/)![1]);
      return { alpha: backgroundColor.includes("/") || backgroundColor.startsWith("rgb") ? alpha : 1, backdropFilter };
    });
  await page.emulateMedia({ colorScheme: "light" });
  await signIn(page);
  await page.getByRole("button", { name: "Weitere Aktionen" }).click();
  const slider = page.getByRole("slider", { name: /Glaseffekt/ });
  await slider.fill("100");
  expect((await look()).alpha).toBeCloseTo(0.62, 2);
  expect((await look()).backdropFilter).toContain("blur(16px)");
  await page.reload();
  await expect.poll(async () => (await look()).alpha).toBeCloseTo(0.62, 2);

  await page.emulateMedia({ contrast: "more" });
  expect(await look()).toEqual({ alpha: 1, backdropFilter: "none" });
  await page.emulateMedia({ contrast: "no-preference" });
  await page.getByRole("button", { name: "Weitere Aktionen" }).click();
  await slider.fill("0");
  expect((await look()).alpha).toBe(1);
});

test("moves the tree by dragging a card, without opening it", async ({ page }) => {
  await signIn(page);
  const max = card(page, /Max Berger/);
  const before = await box(max);
  await page.mouse.move(before.x + 30, before.y + 20);
  await page.mouse.down();
  await page.mouse.move(before.x + 90, before.y + 80, { steps: 5 });
  await page.mouse.up();
  const after = await box(max);
  expect(Math.round(after.x - before.x)).toBe(60);
  await expect(panel(page)).toBeHidden();
});

test("stays quick with 1,000 people", async ({ page, db }) => {
  let generations = 5;
  let tree = buildDynasty(generations);
  while (tree.people.length < 1000) tree = buildDynasty(++generations);
  await saveTree(db, { baseRevision: 1, tree });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signIn(page);
  await expect(page.locator("[data-person-id]").first()).toBeVisible();
  await page.getByRole("button", { name: "Alles zeigen" }).click();

  if (isPhone(page)) await page.getByRole("button", { name: "Weitere Aktionen" }).click();
  const times = await page.evaluate(async () => {
    const button = (name: string) => [...document.querySelectorAll("button")].find((b) => b.textContent === name)!;
    const measured: number[] = [];
    for (const name of ["Rund", "Klassisch", "Rund", "Klassisch"]) {
      const start = performance.now();
      button(name).click();
      await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
      measured.push(performance.now() - start);
    }
    return measured.sort((a, b) => a - b);
  });
  console.log(`${tree.people.length} people, view switches: ${times.map(Math.round).join(", ")} ms`);
  expect(times.at(-1)).toBeLessThan(200);
});
