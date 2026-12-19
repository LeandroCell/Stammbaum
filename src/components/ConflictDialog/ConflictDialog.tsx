import { useEffect, useRef } from "react";
import type { Conflict } from "../../data/useFamilyData";

interface ConflictDialogProps {
  conflict: Conflict;
  onResolve: (choice: "keepMine" | "discardMine") => void;
}

// Has no way to close it without deciding: until then nothing is saved.
export function ConflictDialog({ conflict, onResolve }: ConflictDialogProps) {
  const { fitting, dropped, replacesTree } = conflict;
  const dialogRef = useRef<HTMLDivElement>(null);

  // The dialog can appear while someone is typing. Focusing a button would
  // let the next space decide, so focus the dialog itself, then go back.
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
    return () => previous?.focus();
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="conflict-title"
        aria-describedby="conflict-text"
        className="max-h-full w-full max-w-md overflow-y-auto rounded-lg bg-white p-6 shadow-xl outline-none"
      >
        <h2 id="conflict-title" className="text-lg font-semibold text-slate-900">
          Der Stammbaum wurde inzwischen geändert
        </h2>
        <div id="conflict-text" className="mt-3 space-y-3 text-sm text-slate-700">
          {fitting.length > 0 && (
            <>
              <p>Diese Änderungen von dir sind noch nicht gespeichert:</p>
              <ul className="list-disc pl-5">
                {fitting.map((edit, index) => (
                  <li key={index}>{edit}</li>
                ))}
              </ul>
              <p>
                {replacesTree
                  ? "Übernimmst du sie, ersetzt dein Import den ganzen Stammbaum, auch alles, was inzwischen geändert wurde."
                  : "Du kannst sie in den neuen Stand übernehmen. Habt ihr beide dieselbe Angabe geändert, gilt danach deine."}
              </p>
            </>
          )}
          {dropped.length > 0 && (
            <>
              <p>Diese Änderungen von dir passen nicht mehr und entfallen:</p>
              <ul className="list-disc pl-5">
                {dropped.map(({ label, reason }, index) => (
                  <li key={index}>
                    {label}. {reason}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={() => onResolve("discardMine")}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            {fitting.length > 0 ? "Meine verwerfen" : "Neuen Stand anzeigen"}
          </button>
          {fitting.length > 0 && (
            <button
              type="button"
            onClick={() => onResolve("keepMine")}
            className="rounded-md bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-700"
          >
            Meine übernehmen
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
