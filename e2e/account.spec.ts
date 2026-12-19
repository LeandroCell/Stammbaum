import { expect, signIn, test } from "./fixtures.js";
import { testUser } from "../server/testUser.js";

test("shows nothing of the family before signing in and after signing out", async ({ page }) => {
  await signIn(page, "falsches-Passwort");
  await expect(page.getByRole("alert")).toHaveText("Name oder Passwort ist falsch.");
  await expect(page.getByText("Berger")).toHaveCount(0);

  await signIn(page);
  await expect(page.getByRole("button", { name: /Ben Berger/ })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: /Ben Berger/ })).toBeVisible();

  await page.getByRole("button", { name: "Abmelden" }).click();
  await expect(page.getByRole("button", { name: "Anmelden" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Anmelden" })).toBeVisible();
  await expect(page.getByText("Berger")).toHaveCount(0);
});

test("hides the family in every tab after signing out in one", async ({ page, context }) => {
  await signIn(page);
  await expect(page.getByRole("button", { name: /Ben Berger/ })).toBeVisible();
  const otherTab = await context.newPage();
  await otherTab.goto("/");
  await expect(otherTab.getByRole("button", { name: /Ben Berger/ })).toBeVisible();
  await page.getByRole("button", { name: "Abmelden" }).click();
  await expect(otherTab.getByRole("button", { name: "Anmelden" })).toBeVisible();
  await expect(otherTab.getByText("Berger")).toHaveCount(0);
});

test("changes the password", async ({ page }) => {
  const next = "ein-neues-Testpasswort";
  await signIn(page);
  await page.getByRole("button", { name: "Passwort ändern" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Aktuelles Passwort").fill(testUser.password);
  await dialog.getByLabel("Neues Passwort", { exact: true }).fill(next);
  await dialog.getByLabel("Neues Passwort wiederholen").fill(next);
  await dialog.getByRole("button", { name: "Passwort ändern" }).click();
  await expect(dialog.getByRole("status")).toContainText("geändert");
  await dialog.getByRole("button", { name: "Schließen" }).click();

  await page.getByRole("button", { name: "Abmelden" }).click();
  await signIn(page);
  await expect(page.getByRole("alert")).toBeVisible();
  await signIn(page, next);
  await expect(page.getByRole("button", { name: /Ben Berger/ })).toBeVisible();
});
