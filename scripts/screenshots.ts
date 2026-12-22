import { pathToFileURL } from "node:url";
import { chromium, type Page } from "@playwright/test";
import { build } from "vite";
import { serveDemo } from "../server/staticServer.js";

// npm run screenshots: takes the pictures in docs/screenshots anew. They show
// the demo, so nothing but the invented family can get into them.

export const devices = [
  { name: "desktop", width: 1440, height: 900, scale: 2 },
  { name: "handy", width: 390, height: 844, scale: 3 },
];

export const themes = ["hell", "dunkel"] as const;

export const scenes: { name: string; prepare: (page: Page) => Promise<void> }[] = [
  {
    name: "baum",
    prepare: async (page) => {
      await page.getByRole("button", { name: /Mila Petersen/ }).waitFor();
      // On a phone the whole tree would be too small to read.
      if (page.viewportSize()!.width > 1000) await page.getByRole("button", { name: "Alles zeigen" }).click();
    },
  },
  {
    name: "person",
    prepare: async (page) => {
      await page.getByRole("button", { name: "Person suchen" }).click();
      await page.getByRole("searchbox").fill("Hinrich");
      await page.getByRole("dialog").getByRole("button", { name: /Hinrich Petersen/ }).click();
      await page.getByRole("heading", { name: "Hinrich Petersen" }).waitFor();
    },
  },
];

async function takeAll() {
  await build({ mode: "demo", logLevel: "warn" });
  const demo = await serveDemo();
  const browser = await chromium.launch();
  try {
    const shots = scenes.flatMap((scene) => devices.flatMap((device) => themes.map((theme) => ({ scene, device, theme }))));
    await Promise.all(
      shots.map(async ({ scene, device: { name, width, height, scale }, theme }) => {
        const page = await browser.newPage({
          viewport: { width, height },
          deviceScaleFactor: scale,
          hasTouch: name === "handy",
          isMobile: name === "handy",
          reducedMotion: "reduce",
        });
        const stored = theme === "hell" ? "light" : "dark";
        await page.addInitScript((value) => localStorage.setItem("stammbaum.farbschema", value), stored);
        await page.goto(demo.url);
        await scene.prepare(page);
        // Loaded pictures and a tree that has come to rest.
        await page.waitForLoadState("networkidle");
        await page.waitForTimeout(500);
        await page.screenshot({ path: `docs/screenshots/${scene.name}-${name}-${theme}.png` });
      })
    );
    console.log(`${shots.length} Bilder in docs/screenshots.`);
  } finally {
    await browser.close();
    demo.close();
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await takeAll();
