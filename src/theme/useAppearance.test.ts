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

  it("follows the system in green at first", async () => {
    expect(await freshStore()).toMatchObject({ theme: "auto", accent: "green" });
    expect(page).toMatchObject({ theme: "auto", accent: "green" });
    expect(barColors()).toEqual(["#edf0ee", "#101312"]);
  });

  it("remembers the choice and applies it to the page", async () => {
    const { setTheme, setAccent } = await freshStore();
    setTheme("dark");
    setAccent("berry");
    expect(page).toMatchObject({ theme: "dark", accent: "berry" });
    expect(barColors()).toEqual(["#101312", "#101312"]);
    expect(await freshStore()).toMatchObject({ theme: "dark", accent: "berry" });
  });

  it("ignores unusable stored values", async () => {
    localStorage.setItem("stammbaum.farbschema", "neon");
    localStorage.setItem("stammbaum.akzent", "");
    expect(await freshStore()).toMatchObject({ theme: "auto", accent: "green" });
  });
});
