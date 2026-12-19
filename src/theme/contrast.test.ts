import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

type Rgb = [number, number, number];
type Theme = Record<string, string>;

const css = readFileSync("src/index.css", "utf8");

function readTheme(block: string): Theme {
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]]));
}
const [lightBlock, darkBlock] = [...css.matchAll(/:root \{([^}]+)\}/g)].map((m) => m[1]);
const light = readTheme(lightBlock);
const themes: [string, Theme][] = [
  ["hell", light],
  ["dunkel", { ...light, ...readTheme(darkBlock) }],
];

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

  // Every colour a page can show lies between black and white.
  it.each([0, 0.5, 1])("keeps text on glass readable above anything at strength %s", (strength) => {
    const floor = parseFloat(theme["glass-floor"]) / 100;
    for (const below of [[0, 0, 0], [255, 255, 255]] as Rgb[]) {
      const glass = layer(solid("glass"), 1 - strength * (1 - floor), below);
      for (const surface of [glass, paint(theme.fill, glass)]) {
        expect(contrast(solid("ink"), surface)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(solid("glass-ink-2"), surface)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});
