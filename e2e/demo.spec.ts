import { readdir, readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { expect, test as base } from "@playwright/test";
import { serveDemo } from "../server/staticServer.js";
import { chooseAction } from "./fixtures.js";

const DEMO = "dist-demo";

async function textOf(folder: string): Promise<string> {
  const names = (await readdir(folder, { recursive: true })).filter((name) => extname(name));
  return (await Promise.all(names.map((name) => readFile(join(folder, name), "utf8")))).join("\n");
}

const test = base.extend<{ requests: string[] }>({
  baseURL: async ({}, use) => {
    const demo = await serveDemo();
    await use(demo.url);
    demo.close();
  },
  // Everything the page loads, and every error it reports.
  requests: [
    async ({ page, baseURL }, use) => {
      const requests: string[] = [];
      const problems: string[] = [];
      page.on("request", (request) => requests.push(request.url()));
      page.on("pageerror", (error) => problems.push(error.message));
      page.on("console", (message) => message.type() === "error" && problems.push(message.text()));
      await use(requests);
      const outside = requests.filter((url) => !url.startsWith(baseURL!) && !/^(data|blob):/.test(url));
      expect(outside).toEqual([]);
      expect(requests.filter((url) => url.includes("/api/"))).toEqual([]);
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});

test("the build knows no server", async () => {
  const demo = await textOf(DEMO);
  // How the tree writes down an uploaded file, also in the demo, where it only
  // stands for a picture in memory.
  const withoutFileNames = demo.replaceAll("/api/files/", "");
  expect(withoutFileNames).not.toMatch(/\/api\b(?!\\\/files)/);
  expect(demo).not.toMatch(/\bfetch\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon/);
  expect(demo).not.toMatch(/vercel|neon\.tech|DATABASE_URL|postgres/i);
  expect(demo).toMatch(/Content-Security-Policy.*connect-src (&#39;|')none/);
});

test("both builds bring the licenses of their libraries along", async () => {
  for (const folder of ["dist", DEMO]) {
    const licenses = await readFile(join(folder, "lizenzen.md"), "utf8");
    for (const library of ["react-dom", "d3-zoom", "zustand", "lucide-react", "zod"]) expect(licenses).toContain(library);
  }
});

test("the private app contains nothing of the demo", async () => {
  const app = await textOf("dist");
  expect(await textOf(DEMO)).toContain("Petersen");
  expect(app).not.toContain("Petersen");
  expect(app).not.toContain("Demo");
});

test("shows the invented family at once and says that nothing is kept", async ({ page }) => {
  await page.goto("");
  await expect(page.getByRole("button", { name: /Mila Petersen/ })).toBeVisible();
  await expect(page.getByText("Demo: Änderungen verschwinden beim Neuladen")).toBeVisible();
  await chooseAction(page, "Alle Personen");
  await expect(page.getByRole("dialog").getByText("Dorothea Hansen")).toBeVisible();
});

const pixel = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64"
);

test("lets visitors try everything and forgets it on reload", async ({ page }) => {
  await page.goto("");
  await page.getByRole("button", { name: /Mila Petersen/ }).click();
  await page.getByRole("button", { name: "Bearbeiten" }).click();
  await page.getByLabel("Geburtsort").fill("Kiel");
  await page.getByRole("button", { name: "Bild hinzufügen" }).click();
  // A link would load a picture from somewhere else.
  await expect(page.getByLabel("oder Bild-Link")).toHaveCount(0);
  await page.getByLabel("Foto hochladen").setInputFiles({ name: "a.png", mimeType: "image/png", buffer: pixel });
  await expect(page.getByRole("dialog").locator('img[src^="blob:"]')).toBeVisible();
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByText(/ in Kiel$/)).toBeVisible();
  await expect(page.getByRole("button", { name: /Bild vergrößern/ })).toBeVisible();
  await page.getByRole("button", { name: "Schließen" }).click();

  const gedcom = Buffer.from("0 HEAD\n1 CHAR UTF-8\n0 @I1@ INDI\n1 NAME Nina /Neu/\n0 TRLR\n");
  await page.locator("input[type=file]").setInputFiles({ name: "neu.ged", mimeType: "text/plain", buffer: gedcom });
  await page.getByRole("button", { name: "Stammbaum ersetzen" }).click();
  await expect(page.getByRole("button", { name: /Nina Neu/ })).toBeVisible();

  await chooseAction(page, "Ältere Stände");
  await page.getByRole("dialog").getByRole("listitem").first().getByRole("button").click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Wiederherstellen" }).click();
  await page.getByRole("button", { name: /Mila Petersen/ }).click();
  await expect(page.getByText(/ in Kiel$/)).toBeVisible();

  await page.reload();
  await page.getByRole("button", { name: /Mila Petersen/ }).click();
  await expect(page.getByText(/ in Hamburg$/)).toBeVisible();
});

test("shows the pictures of the family", async ({ page }) => {
  await page.goto("");
  await chooseAction(page, "Alle Personen");
  await page.getByRole("searchbox").fill("Peter Petersen");
  await page.getByRole("dialog").getByRole("button", { name: /^Peter Petersen/ }).click();
  const picture = page.getByRole("button", { name: /Bild vergrößern/ }).locator("img");
  await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
});
