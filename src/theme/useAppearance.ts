import { create } from "zustand";
import { readSetting, writeSetting } from "./storedSetting";

export const THEMES = [
  { value: "auto", label: "Auto" },
  { value: "light", label: "Hell" },
  { value: "dark", label: "Dunkel" },
] as const;

// The colours themselves are in src/index.css.
export const ACCENTS = [
  { value: "green", label: "Blattgrün" },
  { value: "blue", label: "Blau" },
  { value: "violet", label: "Violett" },
  { value: "berry", label: "Beere" },
  { value: "amber", label: "Bernstein" },
  { value: "graphite", label: "Graphit" },
] as const;

export type Theme = (typeof THEMES)[number]["value"];
export type Accent = (typeof ACCENTS)[number]["value"];

// index.html starts with the same two.
const DEFAULT_THEME: Theme = "dark";
const DEFAULT_ACCENT: Accent = "amber";

function readStored<T extends string>(key: string, options: readonly { value: T }[], fallback: T): T {
  const stored = readSetting(key);
  return options.find(({ value }) => value === stored)?.value ?? fallback;
}

function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  // Colours the browser's own bars on phones. Each tag is for one system setting.
  const tags = document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]');
  for (const tag of tags) {
    const isDark = theme === "auto" ? tag.getAttribute("media")!.includes("dark") : theme === "dark";
    tag.content = isDark ? "#101312" : "#edf0ee";
  }
}

function applyAccent(accent: Accent) {
  document.documentElement.dataset.accent = accent;
}

interface AppearanceState {
  theme: Theme;
  accent: Accent;
  setTheme: (theme: Theme) => void;
  setAccent: (accent: Accent) => void;
}

export const useAppearance = create<AppearanceState>((set) => {
  const theme = readStored("farbschema", THEMES, DEFAULT_THEME);
  const accent = readStored("akzent", ACCENTS, DEFAULT_ACCENT);
  applyTheme(theme);
  applyAccent(accent);
  return {
    theme,
    accent,
    setTheme: (next) => {
      applyTheme(next);
      writeSetting("farbschema", next);
      set({ theme: next });
    },
    setAccent: (next) => {
      applyAccent(next);
      writeSetting("akzent", next);
      set({ accent: next });
    },
  };
});
