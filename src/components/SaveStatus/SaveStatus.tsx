import { useRef } from "react";
import type { SaveState } from "../../data/useFamilyData";

interface SaveStatusProps {
  state: SaveState;
  error: Error | null;
  onRetry: () => void;
  onDiscard: () => void;
}

const LABELS: Record<Exclude<SaveState, "failed">, string> = {
  saving: "Wird gespeichert …",
  saved: "Gespeichert",
  conflict: "Noch nicht gespeichert",
};

export function SaveStatus({ state, error, onRetry, onDiscard }: SaveStatusProps) {
  // Right after opening there is nothing worth reporting yet.
  const hasSaved = useRef(false);
  if (state !== "saved") hasSaved.current = true;

  if (state === "failed") {
    return (
      <div role="alert" className="notice flex-wrap">
        <span className="text-danger">Nicht gespeichert. {error?.message}</span>
        <span className="-my-2 -mr-2 ml-auto flex">
          <button type="button" onClick={onDiscard} className="btn px-3">
            Verwerfen
          </button>
          <button type="button" onClick={onRetry} className="btn px-3 text-accent">
            Erneut versuchen
          </button>
        </span>
      </div>
    );
  }
  // "Gespeichert" steps back after a moment, so that it covers nothing.
  return (
    <p role="status" className={`notice pointer-events-none ${state !== "saved" ? "" : hasSaved.current ? "fade-later" : "opacity-0"}`}>
      {LABELS[state]}
    </p>
  );
}
