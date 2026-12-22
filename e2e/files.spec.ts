import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import type { Db } from "../server/db.js";
import { testUser } from "../server/testUser.js";
import { loadTree } from "../server/tree.js";
import { chooseAction, expect, signIn, test } from "./fixtures.js";

const pdf = { name: "Taufschein.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.7\nerfunden") };
const card = (page: Page) => page.getByRole("main").getByRole("button", { name: /Max Berger/ });
const panel = (page: Page) => page.getByRole("complementary", { name: "Person" });
const form = (page: Page) => page.getByRole("dialog", { name: "Person bearbeiten" });
const personIn = async (db: Db) => (await loadTree(db)).tree.people.find(({ id }) => id === "me")!;

async function openForm(page: Page) {
  await signIn(page);
  await card(page).click();
  await panel(page).getByRole("button", { name: "Bearbeiten" }).click();
}

async function save(page: Page) {
  await form(page).getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByText("Gespeichert", { exact: true })).toBeVisible();
}

// What a phone saves: a large photo lying on its side, with the place inside.
async function phonePhoto(page: Page): Promise<Buffer> {
  const base64 = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [3000, 2000];
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#4a7";
    context.fillRect(0, 0, 3000, 2000);
    return canvas.toDataURL("image/jpeg").split(",")[1];
  });
  const plain = Buffer.from(base64, "base64");
  const entry = (tag: number, type: number, count: number, value: number) => {
    const bytes = Buffer.alloc(12);
    bytes.writeUInt16LE(tag, 0);
    bytes.writeUInt16LE(type, 2);
    bytes.writeUInt32LE(count, 4);
    bytes.writeUInt32LE(value, 8);
    return bytes;
  };
  const text = Buffer.from("GEHEIMER ORT\0\0");
  const count = (n: number) => Buffer.from([n, 0]);
  const end = Buffer.alloc(4);
  // Offsets: directory at 8, place directory at 50, texts at 68 and 82.
  const tiff = Buffer.concat([
    Buffer.from("II*\0\x08\0\0\0", "latin1"),
    count(3), entry(0x010e, 2, 13, 68), entry(0x0112, 3, 1, 6), entry(0x8825, 4, 1, 50), end,
    count(1), entry(0x0012, 2, 13, 82), end,
    text, text,
  ]);
  const content = Buffer.concat([Buffer.from("Exif\0\0"), tiff]);
  const head = Buffer.from([0xff, 0xe1, 0, 0]);
  head.writeUInt16BE(content.length + 2, 2);
  return Buffer.concat([plain.subarray(0, 2), head, content, plain.subarray(2)]);
}

test("uploads a phone photo upright, smaller and without its place", async ({ page, db }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const photo = await phonePhoto(page);
  expect(photo.includes("GEHEIMER ORT")).toBe(true);
  await openForm(page);
  await form(page).getByRole("button", { name: "Bild hinzufügen" }).click();
  await form(page).getByLabel("Foto hochladen").setInputFiles({ name: "IMG_1.jpg", mimeType: "image/jpeg", buffer: photo });
  await expect(form(page).getByLabel("Foto hochladen")).toBeHidden();
  await form(page).getByLabel("Bildunterschrift").fill("Am Hof");
  await save(page);

  const [{ url }] = (await personIn(db)).photos!;
  const sizes = await page.evaluate(async (path) => {
    const sizeOf = async (src: string) => {
      const image = await createImageBitmap(await (await fetch(src)).blob());
      return [image.width, image.height];
    };
    return [await sizeOf(path), await sizeOf(`${path}?size=thumb`)];
  }, url);
  expect(sizes).toEqual([[1067, 1600], [213, 320]]);
  const [stored] = await db.query<{ data: Uint8Array; thumb: Uint8Array }>("SELECT data, thumb FROM files");
  for (const bytes of [stored.data, stored.thumb]) expect(Buffer.from(bytes).includes("GEHEIMER ORT")).toBe(false);

  // Also there after loading anew: on the card, in the panel and large.
  await page.reload();
  const isShown = (image: HTMLImageElement) => image.complete && image.naturalWidth > 0;
  await expect.poll(() => card(page).locator("img").evaluate(isShown)).toBe(true);
  await card(page).click();
  await panel(page).getByRole("button", { name: "Bild vergrößern: Am Hof" }).click();
  await expect.poll(() => page.getByRole("dialog", { name: "Bild" }).getByAltText("Am Hof").evaluate(isShown)).toBe(true);
});

test("leaves no photo in the browser after signing out", async ({ page, db }) => {
  await signIn(page);
  await expect(card(page)).toBeVisible();
  const [{ id }] = await db.query<{ id: string }>(
    "INSERT INTO files (type, data, thumb) VALUES ('image/jpeg', 'x', 'x') RETURNING id"
  );
  // Asks the cache first, however old the answer in it is.
  const statusOf = () => page.evaluate(async (path) => (await fetch(path, { cache: "force-cache" })).status, `/api/files/${id}`);
  expect(await statusOf()).toBe(200);
  await chooseAction(page, "Abmelden");
  await expect(page.getByRole("button", { name: "Anmelden" })).toBeVisible();
  expect(await statusOf()).toBe(401);
});

test("explains files that aren't possible", async ({ page, db }) => {
  await openForm(page);
  await form(page).getByRole("button", { name: "Bild hinzufügen" }).click();
  const svg = { name: "a.svg", mimeType: "image/svg+xml", buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>') };
  await form(page).getByLabel("Foto hochladen").setInputFiles(svg);
  await expect(form(page).getByText("Dieses Bild lässt sich hier nicht öffnen")).toBeVisible();
  await form(page).getByRole("button", { name: "Dokument hinzufügen" }).click();
  await form(page).getByLabel("PDF hochladen").last().setInputFiles({ ...pdf, buffer: Buffer.from("<html>") });
  await expect(form(page).getByText("Hier sind nur PDF-Dateien möglich.")).toBeVisible();
  expect(await db.query("SELECT 1 FROM files")).toEqual([]);
});

test("adds a PDF and a source, opens and removes them", async ({ page, db }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openForm(page);
  await form(page).getByRole("button", { name: "Dokument hinzufügen" }).click();
  await form(page).getByLabel("PDF hochladen").last().setInputFiles(pdf);
  await expect(form(page).getByText("Datei ist hochgeladen.")).toBeVisible();
  await form(page).getByRole("button", { name: "Quelle hinzufügen" }).click();
  await form(page).getByLabel("Titel*").nth(1).fill("Kirchenbuch");
  await form(page).getByLabel("Link", { exact: true }).last().fill("https://example.com/buch");
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect(violations.map(({ id }) => id)).toEqual([]);
  await save(page);

  await expect(panel(page).getByRole("link", { name: "Kirchenbuch" })).toHaveAttribute("href", "https://example.com/buch");
  const download = page.waitForEvent("download");
  await panel(page).getByRole("link", { name: "Taufschein" }).click();
  expect((await download).suggestedFilename()).toBe("Taufschein.pdf");
  expect(await readFile(await (await download).path())).toEqual(pdf.buffer);

  await panel(page).getByRole("button", { name: "Bearbeiten" }).click();
  await form(page).getByRole("button", { name: "Dokumente-Eintrag entfernen" }).last().click();
  await form(page).getByRole("button", { name: "Quellen-Eintrag entfernen" }).last().click();
  await save(page);
  await expect.poll(async () => (await personIn(db)).documents?.map(({ title }) => title)).toEqual(["Einbürgerungsurkunde"]);
  expect((await personIn(db)).sources).toHaveLength(1);
});

test("returns to the form after the session ended during an upload", async ({ page, db }) => {
  await openForm(page);
  await form(page).getByLabel("Biografie").fill("Noch nicht gespeichert");
  await form(page).getByRole("button", { name: "Dokument hinzufügen" }).click();
  await db.query("DELETE FROM sessions");
  await form(page).getByLabel("PDF hochladen").last().setInputFiles(pdf);
  await expect(page.getByRole("button", { name: "Anmelden" })).toBeVisible();
  await signInAgain(page);
  await expect(form(page).getByLabel("Biografie")).toHaveValue("Noch nicht gespeichert");
  await form(page).getByLabel("PDF hochladen").last().setInputFiles(pdf);
  await expect(form(page).getByText("Datei ist hochgeladen.")).toBeVisible();
});

async function signInAgain(page: Page) {
  await page.getByLabel("Name").fill(testUser.name);
  await page.getByLabel("Passwort").fill(testUser.password);
  await page.getByRole("button", { name: "Anmelden" }).click();
}
