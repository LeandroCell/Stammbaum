import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

async function freshStore() {
  vi.resetModules();
  return (await import("./useAppearance")).useAppearance.getState();
}
const page = document.documentElement.dataset;
const barColors = () => [...document.querySelectorAll("meta")].map((tag) => tag.content);

describe("useAppearance", () => {
  beforeEach(() => {
    localStorage.clear();
    document.head.innerHTML =
      '<meta name="theme-color" content="" media="(prefers-color-scheme: light)">' +
      '<meta name="theme-color" content="" media="(prefers-color-scheme: dark)">';
  });

  it("is dark and amber at first", async () => {
    expect(await freshStore()).toMatchObject({ theme: "dark", accent: "amber" });
    expect(page).toMatchObject({ theme: "dark", accent: "amber" });
    expect(barColors()).toEqual(["#101312", "#101312"]);
  });

  it("remembers the choice and applies it to the page", async () => {
    const { setTheme, setAccent } = await freshStore();
    setTheme("auto");
    expect(barColors()).toEqual(["#edf0ee", "#101312"]);
    setTheme("light");
    setAccent("berry");
    expect(page).toMatchObject({ theme: "light", accent: "berry" });
    expect(barColors()).toEqual(["#edf0ee", "#edf0ee"]);
    expect(await freshStore()).toMatchObject({ theme: "light", accent: "berry" });
  });

  it("starts in the same colours as the page itself", async () => {
    const { theme, accent } = await freshStore();
    expect(readFileSync("index.html", "utf8")).toContain(`data-theme="${theme}" data-accent="${accent}"`);
  });

  it("ignores unusable stored values", async () => {
    localStorage.setItem("stammbaum.farbschema", "neon");
    localStorage.setItem("stammbaum.akzent", "");
    expect(await freshStore()).toMatchObject({ theme: "dark", accent: "amber" });
  });
});
