import type { Page } from "@playwright/test";
import { expect, signIn, test } from "./fixtures.js";

test("shows the tree from the database", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => {
    // Browsers report the expected 401 before signing in as an error.
    const isExpected = message.text().includes("status of 401");
    if (message.type() === "error" && !isExpected) problems.push(message.text());
  });

  await signIn(page);
  await expect(page.getByRole("button", { name: /Ben Berger/ })).toBeVisible();
  expect(problems).toEqual([]);
});

test("keeps an edit after reloading the page", async ({ page }) => {
  await signIn(page);
  await page.getByRole("button", { name: /Ben Berger/ }).click();
  await page.getByRole("button", { name: "Bearbeiten" }).click();
  await page.getByLabel("Geburtsort").fill("Kiel");
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByRole("status")).toHaveText("Gespeichert");

  await page.reload();
  await page.getByRole("button", { name: /Ben Berger/ }).click();
  await expect(page.getByText(/ in Kiel$/)).toBeVisible();
});

test("enters parents without going back to the child", async ({ page }) => {
  await signIn(page);
  for (const [firstName, gender] of [["Ida", ""], ["Otto", "male"], ["Erna", "female"]]) {
    await page.getByRole("button", { name: "Neue Person" }).click();
    await page.getByLabel("Vorname").fill(firstName);
    await page.getByLabel("Nachname").fill("Neumann");
    await page.getByLabel("Geschlecht").selectOption(gender);
    if (firstName !== "Ida") {
      await page.getByLabel("Kind", { exact: true }).fill("Ida");
      const found = page.getByRole("button", { name: "Ida Neumann" });
      await expect(found).toBeInViewport({ ratio: 1 });
      await found.click();
    }
    await page.getByRole("button", { name: "Speichern" }).click();
    await expect(page.getByRole("dialog")).toBeHidden();
  }
  await expect(page.getByRole("status")).toHaveText("Gespeichert");

  await page.reload();
  await page.getByRole("button", { name: "Person suchen" }).click();
  await page.getByLabel("Name suchen").fill("Ida Neumann");
  await page.getByRole("listitem").getByRole("button", { name: /Ida Neumann/ }).click();
  const panel = page.getByRole("complementary");
  await expect(panel.getByRole("button", { name: /Otto Neumann/ })).toBeVisible();
  await expect(panel.getByRole("button", { name: /Erna Neumann/ })).toBeVisible();
});

async function changeBirthPlace(page: Page, person: RegExp, place: string) {
  await page.getByRole("button", { name: person }).click();
  await page.getByRole("button", { name: "Bearbeiten" }).click();
  await page.getByLabel("Geburtsort").fill(place);
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByText(new RegExp(` in ${place}$`))).toBeVisible();
}

test("keeps an edit through an outage and saves it on retry", async ({ page }) => {
  await signIn(page);
  await expect(page.getByRole("button", { name: /Ben Berger/ })).toBeVisible();
  await page.route("**/api/tree", (route) => route.abort());
  await changeBirthPlace(page, /Ben Berger/, "Kiel");
  await expect(page.getByRole("alert")).toContainText("Nicht gespeichert. Der Server ist nicht erreichbar.");

  await page.unroute("**/api/tree");
  await page.getByRole("button", { name: "Erneut versuchen" }).click();
  await expect(page.getByRole("status")).toHaveText("Gespeichert");
  await page.reload();
  await page.getByRole("button", { name: /Ben Berger/ }).click();
  await expect(page.getByText(/ in Kiel$/)).toBeVisible();
});

test("loses nobody's edit when two people change the tree", async ({ page, browser, baseURL }) => {
  const other = await (await browser.newContext({ baseURL })).newPage();
  await signIn(page);
  await signIn(other);
  await expect(other.getByRole("button", { name: /Ben Berger/ })).toBeVisible();

  await changeBirthPlace(page, /Ben Berger/, "Kiel");
  await expect(page.getByRole("status")).toHaveText("Gespeichert");
  await changeBirthPlace(other, /Max Berger/, "Hamburg");

  const dialog = other.getByRole("alertdialog");
  await expect(dialog).toContainText("Max Berger geändert");
  await dialog.getByRole("button", { name: "Meine übernehmen" }).click();
  await expect(dialog).toBeHidden();
  await expect(other.getByRole("status")).toHaveText("Gespeichert");

  await page.reload();
  await page.getByRole("button", { name: /Ben Berger/ }).click();
  await expect(page.getByText(/ in Kiel$/)).toBeVisible();
  // On a phone the open panel covers the tree.
  await page.getByRole("button", { name: "Schließen" }).click();
  await page.getByRole("button", { name: /Max Berger/ }).click();
  await expect(page.getByText(/ in Hamburg$/)).toBeVisible();
  await other.context().close();
});
