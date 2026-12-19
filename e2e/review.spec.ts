import type { Page } from "@playwright/test";
import { expect, signIn, test } from "./fixtures.js";

const card = (page: Page, name: RegExp) => page.getByRole("main").getByRole("button", { name });
const panel = (page: Page) => page.getByRole("complementary", { name: "Person" });
const isPhone = (page: Page) => page.viewportSize()!.width < 768;

async function failSaving(page: Page) {
  await page.route("**/api/**", (route) => (route.request().method() === "GET" ? route.continue() : route.abort()));
}

async function changeBirthplace(page: Page) {
  await page.getByRole("button", { name: "Bearbeiten" }).click();
  await page.getByLabel("Geburtsort").fill("Kiel");
  await page.getByRole("button", { name: "Speichern" }).click();
}

// What a tap in the middle of the button would hit.
async function isReachable(page: Page, name: string) {
  return page.getByRole("button", { name, exact: true }).evaluate((button) => {
    const { left, top, width, height } = button.getBoundingClientRect();
    return [0.1, 0.5, 0.9].every((part) =>
      button.contains(document.elementFromPoint(left + width * part, top + height / 2))
    );
  });
}

test("still asks before throwing input away after the window was turned", async ({ page }) => {
  await signIn(page);
  await page.getByRole("button", { name: "Neue Person" }).click();
  await page.getByLabel("Vorname").fill("Nina");
  const { width, height } = page.viewportSize()!;
  await page.setViewportSize(isPhone(page) ? { width: height, height: width } : { width: 600, height: 900 });
  await page.waitForTimeout(200);
  let questions = 0;
  page.on("dialog", (question) => {
    questions++;
    void question.dismiss();
  });
  await page.keyboard.press("Escape");
  await expect(page.getByLabel("Vorname")).toHaveValue("Nina");
  expect(questions).toBe(1);
});

for (const width of [768, 820, 900, 1024, 1280]) {
  test(`keeps bar, panel and failure message apart at ${width} px`, async ({ page }) => {
    test.skip(isPhone(page), "covered by the phone tests");
    await page.setViewportSize({ width, height: 390 });
    await signIn(page);
    await failSaving(page);
    await page.getByRole("button", { name: "Alles zeigen" }).click();
    await card(page, /Max Berger/).focus();
    await page.keyboard.press("Enter");
    expect(await isReachable(page, "Schließen")).toBe(true);
    await changeBirthplace(page);
    const message = page.getByRole("alert");
    await expect(message).toContainText("Nicht gespeichert");
    expect(await message.evaluate((m) => m.scrollWidth - m.clientWidth)).toBeLessThanOrEqual(0);
    expect((await message.boundingBox())!.width).toBeGreaterThan(250);
    for (const name of ["Schließen", "Verwerfen", "Erneut versuchen", "Vergrößern", "Alles zeigen"]) {
      expect.soft(await isReachable(page, name), name).toBe(true);
    }
  });
}

test("keeps the failure message off the head of the full sheet", async ({ page }) => {
  test.skip(!isPhone(page), "phone only");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signIn(page);
  await failSaving(page);
  await card(page, /Ben Berger/).click();
  await changeBirthplace(page);
  await expect(page.getByRole("alert")).toContainText("Nicht gespeichert");
  await page.getByRole("button", { name: "Details vergrößern" }).click();
  for (const name of ["Details verkleinern", "Schließen", "Erneut versuchen"]) {
    expect.soft(await isReachable(page, name), name).toBe(true);
  }
  // Scrolled to the end, the message covers nothing that can be pressed.
  await page.getByRole("button", { name: "Löschen" }).evaluate((button) => {
    button.parentElement!.scrollTop = button.parentElement!.scrollHeight;
  });
  expect(await isReachable(page, "Löschen")).toBe(true);
});

test("closes with Escape wherever the focus is", async ({ page }) => {
  await signIn(page);
  await card(page, /Max Berger/).click();
  await page.getByText("Mittelpunkt des Beispiel-Stammbaums.").click();
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await page.getByRole("button", { name: "Weitere Aktionen" }).click();
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await page.keyboard.press("Escape");
  await expect(page.getByRole("group", { name: "Weitere Aktionen" })).toBeHidden();
  await expect(panel(page)).toBeVisible();
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await page.keyboard.press("Escape");
  await expect(panel(page)).toBeHidden();
});

test("continues in the tree after deleting a person", async ({ page }) => {
  await signIn(page);
  await card(page, /Ben Berger/).click();
  page.once("dialog", (question) => question.accept());
  await page.getByRole("button", { name: "Löschen" }).click();
  await expect(card(page, /Ben Berger/)).toBeHidden();
  await expect(page.getByRole("main")).toBeFocused();
});

test("does not zoom when a card is tapped twice", async ({ page }) => {
  test.skip(!isPhone(page), "phone only");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signIn(page);
  const { x, y, width } = (await card(page, /Anna Berger/).boundingBox())!;
  await page.touchscreen.tap(x + 30, y + 15);
  await page.touchscreen.tap(x + 30, y + 15);
  await page.waitForTimeout(500);
  expect((await card(page, /Anna Berger/).boundingBox())!.width).toBeCloseTo(width, 0);
});

test("survives twice the text size", async ({ page }) => {
  test.skip(!isPhone(page), "phone only");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signIn(page);
  // A small phone and a wide font, because the system's own differs.
  await page.setViewportSize({ width: 360, height: 600 });
  await page.evaluate(() => Object.assign(document.documentElement.style, { fontSize: "32px", fontFamily: "monospace" }));
  const overflowing = (selector: string) =>
    page.locator(selector).evaluateAll((all) =>
      all.filter((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1).map((e) => e.textContent)
    );
  expect(await overflowing("[data-person-id]")).toEqual([]);
  await page.getByRole("button", { name: "Weitere Aktionen" }).click();
  expect(await overflowing("#more-actions button")).toEqual([]);
  await page.getByRole("button", { name: "Aussehen" }).click();
  expect(await overflowing("#more-actions button")).toEqual([]);
  await page.keyboard.press("Escape");
  await card(page, /Ben Berger/).click();
  const center = (await page.getByRole("button", { name: "Zentrieren" }).boundingBox())!;
  const edit = (await page.getByRole("button", { name: "Bearbeiten" }).boundingBox())!;
  expect(center.x + center.width <= edit.x || center.y + center.height <= edit.y).toBe(true);
  expect(edit.x + edit.width).toBeLessThanOrEqual(360);
  // The label may be wider than its button, so the boxes alone prove little.
  expect(await overflowing("aside button:not([aria-label])")).toEqual([]);
  await page.getByRole("button", { name: "Bearbeiten" }).click();
  expect(await overflowing("dialog button")).toEqual([]);
  const field = (await page.getByLabel("Vorname").boundingBox())!;
  expect(field.x + field.width).toBeLessThanOrEqual(360);
});

test("draws the missing cards when the window only gets higher", async ({ page }) => {
  test.skip(isPhone(page), "desktop only");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1200, height: 200 });
  await signIn(page);
  for (let i = 0; i < 4; i++) await page.getByRole("button", { name: "Vergrößern" }).click();
  const before = await page.locator("[data-person-id]").count();
  await page.setViewportSize({ width: 1200, height: 1400 });
  await expect.poll(() => page.locator("[data-person-id]").count()).toBeGreaterThan(before);
});

test("obeys the keyboard right after the sheet was dragged with a finger", async ({ page }) => {
  test.skip(!isPhone(page), "phone only");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signIn(page);
  await card(page, /Ben Berger/).click();
  const grabber = page.getByRole("button", { name: /^Details/ });
  const { y } = (await grabber.boundingBox())!;
  const finger = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", at?: number) =>
    finger.send("Input.dispatchTouchEvent", { type, touchPoints: at === undefined ? [] : [{ x: 180, y: at }] });
  await touch("touchStart", y + 10);
  for (let at = y; at > 130; at -= 40) await touch("touchMove", at);
  await page.waitForTimeout(120);
  await touch("touchEnd");
  await expect(grabber).toHaveAttribute("aria-expanded", "true");
  await grabber.focus();
  await page.keyboard.press("Enter");
  await expect(grabber).toHaveAttribute("aria-expanded", "false");
});

test("leaves nothing invisible in the way once a notice has faded", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signIn(page);
  await page.locator("input[type=file]").setInputFiles({
    name: "eine.ged",
    mimeType: "text/plain",
    buffer: Buffer.from("0 HEAD\n0 @I1@ INDI\n1 NAME Eva /Muster/\n0 TRLR"),
  });
  await page.getByRole("button", { name: "Stammbaum ersetzen" }).click();
  const notice = page.getByText("Gespeichert", { exact: true });
  await expect(notice).toBeVisible();
  // Playwright counts transparent elements as visible, as does a finger.
  await expect(notice).toBeHidden();
});
