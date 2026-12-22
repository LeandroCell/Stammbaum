import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { chooseAction, expect, signIn, test } from "./fixtures.js";

// SPEC.md, success criteria 2, 4, 7 and 8: the whole way through the app, at
// both widths, in light and dark, with the glass off and at its strongest.

const card = (page: Page, name: RegExp) => page.getByRole("main").getByRole("button", { name });
const panel = (page: Page) => page.getByRole("complementary", { name: "Person" });
const pixel = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64"
);

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect.soft(violations.map(({ id, nodes }) => `${id}: ${nodes.map((n) => n.html).join(" | ")}`)).toEqual([]);
  // Nothing may reach beyond the window sideways.
  expect.soft(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

for (const theme of ["light", "dark"]) {
  for (const glass of ["0", "100"]) {
    test(`works from signing in to restoring, ${theme}, glass ${glass} %`, async ({ page, browser, browserName, baseURL }) => {
      test.skip(browserName === "webkit", "The other tests cover WebKit; this one is about sizes and colours");
      test.setTimeout(60_000);
      await page.emulateMedia({ reducedMotion: "reduce" });
      const look = ([theme, glass]: string[]) => {
        localStorage.setItem("stammbaum.farbschema", theme);
        localStorage.setItem("stammbaum.glas", glass);
      };
      await page.addInitScript(look, [theme, glass]);
      await signIn(page);
      await expect(card(page, /Ben Berger/)).toBeVisible();
      await page.getByRole("button", { name: "Weitere Aktionen" }).click();
      await page.getByRole("button", { name: "Aussehen" }).click();
      await expect(page.getByRole("slider", { name: /Glaseffekt/ })).toHaveValue(glass);
      await expectAccessible(page);
      await page.keyboard.press("Escape");

      // A new person with a photo and a father, chosen by keyboard only.
      await page.getByRole("button", { name: "Neue Person" }).click();
      await page.getByLabel("Vorname").fill("Nora");
      await page.getByLabel("Nachname").fill("Berger");
      await page.getByRole("button", { name: "Bild hinzufügen" }).click();
      await page.getByLabel("Foto hochladen").setInputFiles({ name: "a.png", mimeType: "image/png", buffer: pixel });
      await expect(page.getByRole("dialog").locator("img")).toBeVisible();
      await page.getByLabel("Vater").focus();
      await page.keyboard.type("Max Berger");
      await page.keyboard.press("Tab");
      await page.keyboard.press("Tab");
      await page.keyboard.press("Enter");
      await expect(page.getByLabel("Vater")).toHaveValue(/Max Berger/);
      await expectAccessible(page);
      await page.getByRole("button", { name: "Speichern" }).click();
      await expect(page.getByText("Gespeichert", { exact: true })).toBeVisible();

      // Also there on a second device.
      const other = await (await browser.newContext({ baseURL })).newPage();
      await signIn(other);
      await expect(other.getByRole("button", { name: "Person suchen" })).toBeVisible();
      await other.getByRole("button", { name: "Person suchen" }).click();
      await other.getByLabel("Name suchen").fill("nora");
      await other.getByRole("dialog").getByRole("button", { name: /Nora Berger/ }).click();
      const photo = panel(other).getByRole("button", { name: "Bild vergrößern" }).locator("img");
      await expect.poll(() => photo.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(1);
      await expect(panel(other).getByRole("button", { name: /Max Berger/ })).toBeVisible();
      await other.context().close();

      await page.getByRole("button", { name: "Person suchen" }).click();
      await page.getByLabel("Name suchen").fill("nora");
      await expectAccessible(page);
      await page.getByRole("dialog").getByRole("button", { name: /Nora Berger/ }).click();
      await expectAccessible(page);
      page.once("dialog", (question) => question.accept());
      await panel(page).getByRole("button", { name: "Löschen" }).click();
      await expect(panel(page)).toBeHidden();
      await expect(page.getByText("Gespeichert", { exact: true })).toBeVisible();

      // An import replaces everyone, and restoring brings them back.
      const gedcom = Buffer.from("0 @I1@ INDI\n1 NAME Eva /Neu/");
      await page.locator("input[type=file]").setInputFiles({ name: "neu.ged", mimeType: "text/plain", buffer: gedcom });
      await expectAccessible(page);
      await page.getByRole("button", { name: "Stammbaum ersetzen" }).click();
      await expect(card(page, /Eva Neu/)).toBeVisible();
      await chooseAction(page, "Ältere Stände");
      await expect(page.getByRole("dialog").getByRole("listitem").first()).toBeVisible();
      await expectAccessible(page);
      await page.getByRole("dialog").getByRole("listitem").first().getByRole("button").click();
      await page.getByRole("alertdialog").getByRole("button", { name: "Wiederherstellen" }).click();
      await expect(card(page, /Ben Berger/)).toBeVisible();

      if (page.viewportSize()!.width < 768) await page.getByRole("button", { name: "Weitere Aktionen" }).click();
      await page.getByRole("button", { name: "Rund" }).click();
      await expect(page.getByRole("button", { name: "Rund" })).toHaveAttribute("aria-pressed", "true");
      await page.keyboard.press("Escape");
      await expect(card(page, /Karl Berger/)).toBeAttached();
      await expectAccessible(page);
      await chooseAction(page, "Abmelden");
      await expect(page.getByRole("button", { name: "Anmelden" })).toBeVisible();
    });
  }
}
