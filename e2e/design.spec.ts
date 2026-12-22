import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";
import { expect, openLook, signIn, test } from "./fixtures.js";
import { buildAncestors, buildDynasty } from "../src/layout/largeTree.fixture.js";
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

for (const theme of ["light", "dark"] as const) {
  test(`has no detectable barriers, ${theme}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript((value) => localStorage.setItem("stammbaum.farbschema", value), theme);
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Anmelden" })).toBeVisible();
    await expectAccessible(page);

    await signIn(page);
    await expect(card(page, /Ben Berger/)).toBeVisible();
    await expectAccessible(page);

    await page.getByRole("button", { name: "Weitere Aktionen" }).click();
    await expectAccessible(page);
    await page.getByRole("button", { name: "Aussehen" }).click();
    await expectAccessible(page);
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Person suchen" }).click();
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
  await openLook(page);
  const slider = page.getByRole("slider", { name: /Glaseffekt/ });
  await slider.fill("100");
  expect((await look()).alpha).toBeCloseTo(0.3, 2);
  expect((await look()).backdropFilter).toContain("blur(5px)");
  await page.reload();
  await expect.poll(async () => (await look()).alpha).toBeCloseTo(0.3, 2);

  await page.emulateMedia({ contrast: "more" });
  expect(await look()).toEqual({ alpha: 1, backdropFilter: "none" });
  await page.emulateMedia({ contrast: "no-preference" });
  await openLook(page);
  await slider.fill("0");
  expect((await look()).alpha).toBe(1);
});

// The contrast test relies on this: the filter behind clear glass has to limit
// what is too dark or too bright for the text. Measured on the screen.
for (const { theme, behind, from, to } of [
  { theme: "Hell", behind: "black", from: 125, to: 165 },
  { theme: "Hell", behind: "white", from: 250, to: 255 },
  { theme: "Dunkel", behind: "white", from: 60, to: 90 },
  { theme: "Dunkel", behind: "black", from: 5, to: 25 },
]) {
  for (const isChromium of [true, false]) {
    const name = `${theme} above ${behind}, ${isChromium ? "Chromium" : "other browsers"}`;
    test(`keeps clear glass within its limits, ${name}`, async ({ page, browserName }) => {
      test.skip(browserName === "webkit", "Playwright's WebKit draws no backdrop filters on Windows");
      if (!isChromium) {
        await page.addInitScript(() => Object.defineProperty(navigator, "userAgent", { value: "CriOS Safari" }));
      }
      await signIn(page);
      await openLook(page);
      await page.getByRole("button", { name: theme, exact: true }).click();
      await page.getByRole("slider", { name: /Glaseffekt/ }).fill("100");
      await page.keyboard.press("Escape");
      await page.evaluate((color) => {
        const cover = document.createElement("div");
        Object.assign(cover.style, { position: "absolute", inset: "0", background: color });
        document.querySelector("main")!.append(cover);
      }, behind);
      const bar = page.getByRole("navigation", { name: "Werkzeuge" });
      expect(await bar.evaluate((element) => element.classList.contains("glass-cuts"))).toBe(isChromium);
      const { x, y, height } = await box(bar);
      // The whole window, because blurred glass is missing in small clips.
      const image = (await page.screenshot({ scale: "css" })).toString("base64");
      // Between the rim and the title there is nothing but glass.
      const color = await page.evaluate(
        async ({ image, x, y }) => {
          const picture = new Image();
          picture.src = `data:image/png;base64,${image}`;
          await picture.decode();
          const context = document.createElement("canvas").getContext("2d")!;
          context.drawImage(picture, -x, -y);
          return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
        },
        { image, x: Math.round(x + 14), y: Math.round(y + height / 2) }
      );
      expect(Math.min(...color)).toBeGreaterThanOrEqual(from);
      expect(Math.max(...color)).toBeLessThanOrEqual(to);
    });
  }
}

test("keeps the chosen brightness and accent, whatever the system says", async ({ page }) => {
  const colors = () =>
    page.evaluate(() => ({
      background: getComputedStyle(document.body).backgroundColor,
      accent: getComputedStyle([...document.querySelectorAll("nav button")].find((b) => b.textContent === "Neue Person")!)
        .backgroundColor,
    }));
  await page.emulateMedia({ colorScheme: "light" });
  await signIn(page);
  await expect(page.getByRole("button", { name: "Neue Person" })).toBeVisible();
  const chosen = { background: "rgb(237, 240, 238)", accent: "rgb(31, 95, 168)" };
  expect(await colors()).toEqual({ background: "rgb(16, 19, 18)", accent: "rgb(238, 176, 122)" });

  await openLook(page);
  await page.getByRole("button", { name: "Hell" }).click();
  await page.getByRole("button", { name: "Blau" }).click();
  await expect.poll(colors).toEqual(chosen);
  await page.emulateMedia({ colorScheme: "dark" });
  await page.reload();
  await expect(page.getByRole("button", { name: "Neue Person" })).toBeVisible();
  expect(await colors()).toEqual(chosen);

  await openLook(page);
  await page.getByRole("button", { name: "Auto" }).click();
  expect((await colors()).background).toBe("rgb(16, 19, 18)");
  await page.emulateMedia({ colorScheme: "light" });
  expect((await colors()).background).toBe("rgb(237, 240, 238)");
});

test("marks a choice in the chosen accent instead of blue", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("stammbaum.akzent", "berry"));
  await signIn(page);
  await page.getByRole("button", { name: "Neue Person" }).click();
  const berry = "rgb(240, 160, 196)";
  const selection = await page.getByLabel("Vorname").evaluate((e) => getComputedStyle(e, "::selection").backgroundColor);
  expect(selection).toBe(berry);

  const gender = page.getByLabel("Geschlecht");
  test.skip(!(await gender.evaluate(() => CSS.supports("appearance", "base-select"))), "the system draws the list");
  await gender.click();
  const option = page.getByRole("option", { name: "Weiblich" });
  await option.hover();
  const marked = () => gender.evaluate((e, color) => [...e.querySelectorAll("option")].filter((o) => getComputedStyle(o).backgroundColor === color).map((o) => o.textContent), berry);
  expect(await marked()).toEqual(["Weiblich"]);
  await option.click();
  await expect(gender).toHaveValue("female");

  // Closes the list, not the form.
  await gender.click();
  await expect(option).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(option).toBeHidden();
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("marks the part of a date in the chosen accent instead of blue", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "drawn by the system");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => localStorage.setItem("stammbaum.akzent", "berry"));
  await signIn(page);
  await page.getByRole("button", { name: "Neue Person" }).click();
  const field = page.getByLabel("Geburtsdatum");
  await field.focus();
  // Pages can't ask for the style of these parts, so count the pixels.
  const picture = (await field.screenshot()).toString("base64");
  const pixels = await page.evaluate(async (base64) => {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const image = await createImageBitmap(new Blob([bytes]));
    const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
    context.drawImage(image, 0, 0);
    const { data } = context.getImageData(0, 0, image.width, image.height);
    const count = { accent: 0, blue: 0 };
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] === 240 && data[i + 1] === 160 && data[i + 2] === 196) count.accent++;
      if (data[i + 2] - data[i] > 40) count.blue++;
    }
    return count;
  }, picture);
  expect(pixels.accent).toBeGreaterThan(50);
  expect(pixels.blue).toBe(0);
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

test("shows every generation, completely in the window", async ({ page, db }) => {
  const tree = buildAncestors(9);
  await saveTree(db, "Test", { baseRevision: 1, tree });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signIn(page);
  const cards = page.locator("[data-person-id]");
  await expect(cards.first()).toBeVisible();
  for (const view of ["Rund", "Klassisch"]) {
    if (isPhone(page)) await page.getByRole("button", { name: "Weitere Aktionen" }).click();
    await page.getByRole("button", { name: view, exact: true }).click();
    if (isPhone(page)) await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Alles zeigen" }).click();
    await expect(cards).toHaveCount(tree.people.length);
    const outside = await cards.evaluateAll(
      (all) =>
        all.filter((card) => {
          const { left, top, right, bottom } = card.getBoundingClientRect();
          return left < 0 || top < 0 || right > innerWidth || bottom > innerHeight;
        }).length
    );
    expect(outside, view).toBe(0);
  }
});

test("stays quick with 1,000 people", async ({ page, db }) => {
  let generations = 5;
  let tree = buildDynasty(generations);
  while (tree.people.length < 1000) tree = buildDynasty(++generations);
  await saveTree(db, "Test", { baseRevision: 1, tree });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signIn(page);
  await expect(page.locator("[data-person-id]").first()).toBeVisible();
  await page.getByRole("button", { name: "Alles zeigen" }).click();

  if (isPhone(page)) await page.getByRole("button", { name: "Weitere Aktionen" }).click();
  const times = await page.evaluate(async () => {
    const button = (name: string) => [...document.querySelectorAll("button")].find((b) => b.textContent === name)!;
    const measured: Record<string, number[]> = { Rund: [], Klassisch: [] };
    for (let round = 0; round < 5; round++) {
      for (const name of ["Rund", "Klassisch"]) {
        const start = performance.now();
        button(name).click();
        await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
        measured[name].push(performance.now() - start);
      }
    }
    return measured;
  });
  // The median: a busy machine delays single switches by up to a second, but
  // a slow view is slow every time.
  for (const [view, measured] of Object.entries(times)) {
    console.log(`${tree.people.length} people, to "${view}": ${measured.map(Math.round).join(", ")} ms`);
    expect(measured.sort((a, b) => a - b)[2]).toBeLessThan(200);
  }
});
