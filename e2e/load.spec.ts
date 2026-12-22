import { loadTree, saveTree } from "../server/tree.js";
import type { Person, Tree } from "../src/data/types.js";
import { buildDynasty } from "../src/layout/largeTree.fixture.js";
import { chooseAction, expect, signIn, test } from "./fixtures.js";

const VERCEL_LIMIT = 4_500_000;
const PEOPLE = 1000;
const PHOTOS = 300;

const LAST_NAMES = ["Müller", "Schmidt", "Weiß", "Özdemir", "Kowalski"];

function largeTree(photoIds: string[]): Tree {
  let generations = 5;
  let { people, families } = buildDynasty(generations);
  while (people.length < PEOPLE) ({ people, families } = buildDynasty(++generations));
  const kept = people.slice(0, PEOPLE).map(
    (person, i): Person => ({
      ...person,
      firstName: `${person.firstName} ${i}`,
      lastName: LAST_NAMES[i % LAST_NAMES.length],
      birthName: "Beispielname",
      birthDate: `${1800 + (i % 200)}-05-17`,
      birthPlace: "Frankfurt am Main",
      deathPlace: "Frankfurt am Main",
      biography: `${i} `.padEnd(800, "Lebenslauf "),
      sources: [{ id: `s${i}`, title: "Geburtsurkunde", url: "https://example.com/urkunde", note: "Archiv" }],
      ...(i < photoIds.length && { photos: [{ id: `f${i}`, url: `/api/files/${photoIds[i]}`, caption: "Am Hof" }] }),
    })
  );
  const ids = new Set(kept.map(({ id }) => id));
  const known = families.map((family) => ({
    ...family,
    partnerIds: family.partnerIds.filter((id) => ids.has(id)),
    childrenIds: family.childrenIds.filter((id) => ids.has(id)),
  }));
  return { people: kept, families: known.filter((family) => family.partnerIds.length > 0) };
}

test("carries 1,000 people, 300 photos and 50 earlier states", async ({ page, db }) => {
  test.setTimeout(90_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  // As large as photos get: every pixel different.
  const [photo, thumb] = await page.evaluate(() =>
    [1600, 320].map((edge) => {
      const canvas = document.createElement("canvas");
      [canvas.width, canvas.height] = [edge, edge * 0.75];
      const context = canvas.getContext("2d")!;
      const image = context.createImageData(canvas.width, canvas.height);
      for (let i = 0; i < image.data.length; i++) image.data[i] = i % 4 === 3 ? 255 : Math.random() * 255;
      context.putImageData(image, 0, 0);
      return canvas.toDataURL("image/jpeg", 0.85).split(",")[1];
    })
  );
  const files = await db.query<{ id: string }>(
    `INSERT INTO files (type, data, thumb, uploaded_at)
     SELECT 'image/jpeg', decode($1, 'base64'), decode($2, 'base64'), now() - interval '1 year'
     FROM generate_series(1, ${PHOTOS}) RETURNING id`,
    [photo, thumb]
  );
  const tree = largeTree(files.map(({ id }) => id));
  expect(tree.people).toHaveLength(PEOPLE);
  await saveTree(db, "Test", { baseRevision: 1, tree });
  await db.query("INSERT INTO tree_snapshots (tree, saved_at) SELECT tree, now() FROM tree_state, generate_series(1, 49)");

  const sizes: Record<string, number> = {};
  const note = (what: string, bytes: number) => (sizes[what] = Math.max(sizes[what] ?? 0, bytes));
  page.on("request", (request) => {
    const body = request.postDataBuffer();
    if (body) note(`${request.method()} ${new URL(request.url()).pathname}`, body.length);
  });
  page.on("response", async (response) => {
    const { pathname, search } = new URL(response.url());
    if (!pathname.startsWith("/api/")) return;
    const body = await response.body().catch(() => Buffer.alloc(0));
    note(`${response.request().method()} ${pathname.replace(/[0-9a-f-]{36}/, "…")}${search} →`, body.length);
  });

  await signIn(page);
  await expect(page.locator("[data-person-id] img").first()).toBeVisible();

  await page.getByRole("button", { name: "Person suchen" }).click();
  const search = page.getByRole("searchbox", { name: "Name suchen" });
  await expect(search).toBeVisible();
  const times = await search.evaluate(async (input: HTMLInputElement) => {
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    const measure = async (query: string) => {
      const start = performance.now();
      setValue.call(input, query);
      input.dispatchEvent(new Event("input", { bubbles: true }));
      await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
      return performance.now() - start;
    };
    const measured: number[][] = [];
    for (const query of ["mueller", "weiß", "özdemir", "schmidt", "kowalski 19", "niemand", "a"]) {
      const times: number[] = [];
      for (let i = 0; i < 5; i++) {
        times.push(await measure(query));
        await measure("");
      }
      measured.push(times);
    }
    return measured;
  });
  const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
  const first = times.map(([time]) => time);
  console.log(`searches: first ${first.map(Math.round).join(", ")} ms, median ${times.map(median).map(Math.round).join(", ")} ms`);
  // Medians, see "stays quick with 1,000 people". The first time counts on its
  // own: people and pictures seen before appear faster.
  expect(median(first)).toBeLessThan(200);
  expect(Math.max(...times.map(median))).toBeLessThan(200);

  // Open someone with a photo at full size, change them and save.
  await search.fill("Ahn 0");
  await page.getByRole("dialog").getByRole("listitem").getByRole("button").first().click();
  const panel = page.getByRole("complementary", { name: "Person" });
  await panel.getByRole("button", { name: /Bild vergrößern/ }).click();
  await page.keyboard.press("Escape");
  await panel.getByRole("button", { name: "Bearbeiten" }).click();
  await page.getByLabel(/Vorname/).fill("Geändert");
  // Makes this save keep a state and clean up.
  await db.query("UPDATE tree_snapshots SET created_at = now() - interval '1 hour'");
  const start = Date.now();
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByText("Gespeichert", { exact: true })).toBeVisible();
  console.log(`saved with backup and cleanup after ${Date.now() - start} ms`);

  await chooseAction(page, "Ältere Stände");
  const states = page.getByRole("dialog", { name: "Ältere Stände" }).getByRole("listitem");
  await expect(states).toHaveCount(50);
  await states.first().getByRole("button").click();
  await page.getByRole("button", { name: "Wiederherstellen" }).click();
  await expect(page.getByRole("dialog", { name: "Ältere Stände" })).toBeHidden();

  expect((await loadTree(db)).tree).toEqual(tree);
  expect(await db.query("SELECT 1 FROM files")).toHaveLength(PHOTOS);

  console.log(Object.entries(sizes).map(([what, bytes]) => `${what} ${Math.round(bytes / 1000)} kB`).join("\n"));
  expect(sizes["PUT /api/tree"]).toBeGreaterThan(1_000_000);
  expect(sizes["GET /api/files/… →"]).toBeGreaterThan(500_000);
  expect(sizes["POST /api/restorations →"]).toBeGreaterThan(1_000_000);
  expect(Math.max(...Object.values(sizes))).toBeLessThan(VERCEL_LIMIT);
});
