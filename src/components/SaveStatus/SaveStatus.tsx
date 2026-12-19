import type { SaveState } from "../../data/useFamilyData";

interface SaveStatusProps {
  state: SaveState;
  error: Error | null;
  onRetry: () => void;
  onDiscard: () => void;
}

// At the bottom, above the info panel, so it stays in reach on a phone.
const POSITION = "fixed bottom-4 left-1/2 z-20 -translate-x-1/2 rounded-md px-3 py-2 text-sm shadow";

export function SaveStatus({ state, error, onRetry, onDiscard }: SaveStatusProps) {
  if (state === "failed") {
    return (
      <div role="alert" className={`${POSITION} flex w-max max-w-[calc(100vw-2rem)] items-center gap-3 bg-red-50 text-red-700`}>
        <span>Nicht gespeichert. {error?.message}</span>
        <button type="button" onClick={onRetry} className="shrink-0 font-medium underline">
          Erneut versuchen
        </button>
        <button type="button" onClick={onDiscard} className="shrink-0 underline">
          Verwerfen
        </button>
      </div>
    );
  }
  return (
    <p role="status" className={`${POSITION} bg-white/90 text-slate-600`}>
      {state === "saving" ? "Wird gespeichert …" : state === "saved" ? "Gespeichert" : "Noch nicht gespeichert"}
    </p>
  );
}
