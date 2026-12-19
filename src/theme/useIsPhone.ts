import { useSyncExternalStore } from "react";

// The same width as the `md` breakpoint used in class names.
const query = () => window.matchMedia?.("(max-width: 767px)");

export function useIsPhone(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const media = query();
      media?.addEventListener("change", onChange);
      return () => media?.removeEventListener("change", onChange);
    },
    () => query()?.matches ?? false
  );
}

export function allowsMotion(): boolean {
  return window.matchMedia?.("(prefers-reduced-motion: no-preference)").matches ?? false;
}
