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
  // The form closes only after the server has answered.
  await expect(page.getByRole("form", { name: "Person bearbeiten" })).toBeHidden();
  await expect(page.getByText("Geburtsort: Kiel")).toBeVisible();

  await page.reload();
  await page.getByRole("button", { name: /Ben Berger/ }).click();
  await expect(page.getByText("Geburtsort: Kiel")).toBeVisible();
});
