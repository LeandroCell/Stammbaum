import { listErrors } from "../server/errorLog.js";
import { expect, signIn, test } from "./fixtures.js";

test("reports a crash of the page without saying whom it was about", async ({ page, db }) => {
  await signIn(page);
  await expect(page.getByRole("button", { name: /Ben Berger/ })).toBeVisible();
  // An error of the kind and with the address one in the app's code would have.
  await page.evaluate(() => {
    const src = document.querySelector<HTMLScriptElement>("script[src]")!.src;
    const error = new TypeError("Ben Berger");
    error.stack = `TypeError: Ben Berger\n    at x (${src}:1:23)`;
    void Promise.reject(error);
  });
  await expect.poll(async () => (await listErrors(db)).length).toBe(1);
  const [entry] = await listErrors(db);
  expect(entry).toMatchObject({ source: "browser", name: "TypeError", place: expect.stringMatching(/^index-[\w-]{8}\.js:1:23$/) });
  expect(JSON.stringify(entry)).not.toContain("Berger");
});

test("shows a way out when drawing the page fails", async ({ page, db }) => {
  // Data no version of the app has ever saved makes the page crash.
  await db.query(`UPDATE tree_state SET tree = '{"people": [{"id": "x"}], "families": []}'`);
  await signIn(page);
  await expect(page.getByRole("alert")).toContainText("Hier ist etwas schiefgegangen.");
  await expect(page.getByRole("button", { name: "Neu laden" })).toBeVisible();
  await expect.poll(async () => (await listErrors(db)).map(({ name }) => name)).toEqual(["TypeError"]);
});
