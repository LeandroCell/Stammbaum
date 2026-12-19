import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ACCENTS } from "./useAppearance";

type Rgb = [number, number, number];
type Theme = Record<string, string>;

const css = readFileSync("src/index.css", "utf8");

// Picks the light (0) or dark (1) half of every light-dark() pair.
function readTheme(block: string, half: 0 | 1): Theme {
  return Object.fromEntries(
    [...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [
      name,
      value.replace(/light-dark\(([^,]+), ([^)]+)\)/, half ? "$2" : "$1"),
    ])
  );
}
const root = css.match(/:root \{([^}]+)\}/)![1];
const accents = [...css.matchAll(/\[data-accent="(\w+)"\] \{([^}]+)\}/g)];
const themes = ([0, 1] as const).flatMap((half) =>
  accents.map(([, accent, block]): [string, Theme] => [
    `${half ? "dunkel" : "hell"}, ${accent}`,
    { ...readTheme(root, half), ...readTheme(accents[0][2], half), ...readTheme(block, half), half: String(half) },
  ])
);

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
const opacity = (hex: string) => (hex.length > 7 ? parseInt(hex.slice(7, 9), 16) / 255 : 1);
const layer = (top: Rgb, alpha: number, below: Rgb) => top.map((c, i) => c * alpha + below[i] * (1 - alpha)) as Rgb;
const paint = (hex: string, below: Rgb) => layer(rgb(hex), opacity(hex), below);

function luminance(color: Rgb) {
  const [r, g, b] = color.map((c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: Rgb, b: Rgb) {
  const [dark, bright] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (bright + 0.05) / (dark + 0.05);
}

it("finds every accent on offer", () => {
  expect(accents.map(([, accent]) => accent)).toEqual(ACCENTS.map(({ value }) => value));
});

describe.each(themes)("Kontrast, %s", (_name, theme) => {
  const solid = (name: string) => rgb(theme[name]);

  it.each([
    ["ink", "bg"],
    ["ink", "card"],
    ["ink-2", "bg"],
    ["ink-2", "card"],
    ["accent", "card"],
    ["danger", "card"],
    ["on-accent", "accent"],
  ])("%s on %s is readable", (text, surface) => {
    expect(contrast(solid(text), solid(surface))).toBeGreaterThanOrEqual(4.5);
  });

  it("keeps text on filled surfaces readable", () => {
    expect(contrast(solid("ink-2"), paint(theme.fill, solid("card")))).toBeGreaterThanOrEqual(4.5);
  });

  it.each([
    ["line", "bg"],
    ["line", "card"],
    ["accent", "bg"],
  ])("%s on %s can be made out", (line, surface) => {
    expect(contrast(solid(line), solid(surface))).toBeGreaterThanOrEqual(3);
  });

  it("keeps lines visible where the background is tinted the most", () => {
    const perStrength = Number(css.match(/- 0\.5\) \* (\d+)%/)![1]) / 100;
    const tinted = layer(solid("accent"), perStrength / 2, solid("bg"));
    expect(contrast(solid("line"), tinted)).toBeGreaterThanOrEqual(3);
    expect(contrast(solid("accent"), tinted)).toBeGreaterThanOrEqual(3);
  });

  // Every colour a page can show lies between black and white. The filter
  // behind the glass cuts that range; e2e/design.spec.ts measures that it does.
  it.each([0, 0.25, 0.5, 0.75, 1])("keeps text on glass readable above anything at strength %s", (strength) => {
    const isDark = theme.half === "1";
    const limit = Number(theme[isDark ? "glass-dark" : "glass-light"].match(/brightness\((0[.\d]+)\)/)![1]) * 255;
    const range = isDark ? [0, limit] : [255 - limit, 255];
    const floor = parseFloat(theme["glass-floor"]) / 100;
    for (const value of range) {
      const glass = layer(solid("glass"), 1 - strength * (1 - floor), [value, value, value]);
      for (const surface of [glass, paint(theme.fill, glass)]) {
        expect(contrast(solid("ink"), surface)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(solid("glass-ink-2"), surface)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});
