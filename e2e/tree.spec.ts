import { expect, test } from "./fixtures.js";

test("shows the tree from the database", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => message.type() === "error" && problems.push(message.text()));

  await page.goto("/");
  await expect(page.getByRole("button", { name: /Ben Berger/ })).toBeVisible();
  expect(problems).toEqual([]);
});

test("keeps an edit after reloading the page", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Ben Berger/ }).click();
  await page.getByRole("button", { name: "Bearbeiten" }).click();
  await page.getByLabel("Geburtsort").fill("Kiel");
  await page.getByRole("button", { name: "Speichern" }).click();
  // The form closes only after the server has answered.
  await expect(page.getByRole("form", { name: "Person bearbeiten" })).toBeHidden();
  await expect(page.getByText("Geburtsort: Kiel")).toBeVisible();

  await page.reload();
  await page.getByRole("button", { name: /Ben Berger/ }).click();
  await expect(page.getByText("Geburtsort: Kiel")).toBeVisible();
});
