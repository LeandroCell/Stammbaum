import { create } from "zustand";

const STORAGE_KEY = "stammbaum.glas";
const DEFAULT_STRENGTH = 55;

// Storage can be blocked by the browser; the setting then lasts until reload.
function readStored(): number {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    const value = stored === null ? NaN : Number(stored);
    return value >= 0 && value <= 100 ? value : DEFAULT_STRENGTH;
  } catch {
    return DEFAULT_STRENGTH;
  }
}

function apply(strength: number) {
  document.documentElement.style.setProperty("--glass-strength", String(strength / 100));
}

interface GlassState {
  strength: number; // 0 (opaque) to 100
  setStrength: (strength: number) => void;
}

export const useGlassStrength = create<GlassState>((set) => {
  const strength = readStored();
  apply(strength);
  return {
    strength,
    setStrength: (next) => {
      apply(next);
      try {
        localStorage.setItem(STORAGE_KEY, String(next));
      } catch {
        // See readStored.
      }
      set({ strength: next });
    },
  };
});
