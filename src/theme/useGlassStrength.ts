import { create } from "zustand";
import { readSetting, writeSetting } from "./storedSetting";

const DEFAULT_STRENGTH = 55;

function readStored(): number {
  const stored = readSetting("glas");
  const value = stored === null ? NaN : Number(stored);
  return value >= 0 && value <= 100 ? value : DEFAULT_STRENGTH;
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
      writeSetting("glas", String(next));
      set({ strength: next });
    },
  };
});
