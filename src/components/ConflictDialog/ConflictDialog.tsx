interface ConflictDialogProps {
  edits: string[];
  // Why the edits couldn't be repeated on the newer tree.
  error: Error | null;
  onResolve: (choice: "keepMine" | "discardMine") => void;
}

// Has no way to close it without deciding: until then nothing is saved.
export function ConflictDialog({ edits, error, onResolve }: ConflictDialogProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="conflict-title"
        aria-describedby="conflict-text"
        className="max-h-full w-full max-w-md overflow-y-auto rounded-lg bg-white p-6 shadow-xl"
      >
        <h2 id="conflict-title" className="text-lg font-semibold text-slate-900">
          Der Stammbaum wurde inzwischen geändert
        </h2>
        <div id="conflict-text" className="mt-3 space-y-3 text-sm text-slate-700">
          <p>Diese Änderungen von dir sind noch nicht gespeichert:</p>
          <ul className="list-disc pl-5">
            {edits.map((edit, index) => (
              <li key={index}>{edit}</li>
            ))}
          </ul>
          <p>
            Du kannst sie in den neuen Stand übernehmen. Habt ihr beide dieselbe Angabe geändert, gilt danach deine.
          </p>
        </div>
        {error && (
          <p role="alert" className="mt-3 text-sm text-red-700">
            Das Übernehmen ist nicht möglich. {error.message}
          </p>
        )}
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={() => onResolve("discardMine")}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Meine verwerfen
          </button>
          <button
            type="button"
            autoFocus
            onClick={() => onResolve("keepMine")}
            className="rounded-md bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-700"
          >
            Meine übernehmen
          </button>
        </div>
      </div>
    </div>
  );
}
