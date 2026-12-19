import { beforeEach, describe, expect, it, vi } from "vitest";

async function freshStore() {
  vi.resetModules();
  return (await import("./useGlassStrength")).useGlassStrength;
}
const applied = () => document.documentElement.style.getPropertyValue("--glass-strength");

describe("useGlassStrength", () => {
  beforeEach(() => localStorage.clear());

  it("starts with the default and applies it to the page", async () => {
    expect((await freshStore()).getState().strength).toBe(55);
    expect(applied()).toBe("0.55");
  });

  it("remembers the setting, including fully off", async () => {
    (await freshStore()).getState().setStrength(0);
    expect(applied()).toBe("0");
    expect((await freshStore()).getState().strength).toBe(0);
  });

  it.each(["viel", "-5", "300"])("ignores the unusable stored value %s", async (value) => {
    localStorage.setItem("stammbaum.glas", value);
    expect((await freshStore()).getState().strength).toBe(55);
  });

  it("works without storage", async () => {
    const blocked = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const store = await freshStore();
    store.getState().setStrength(80);
    expect(store.getState().strength).toBe(80);
    blocked.mockRestore();
  });
});
