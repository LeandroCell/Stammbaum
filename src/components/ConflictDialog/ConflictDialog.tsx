import type { Conflict } from "../../data/useFamilyData";
import { Modal } from "../Modal/Modal";

interface ConflictDialogProps {
  conflict: Conflict;
  onResolve: (choice: "keepMine" | "discardMine") => void;
}

// Has no way to close it without deciding: until then nothing is saved. It can
// appear while someone is typing, so no button gets the focus.
export function ConflictDialog({ conflict, onResolve }: ConflictDialogProps) {
  const { fitting, dropped, replacesTree } = conflict;
  return (
    <Modal
      role="alertdialog"
      aria-labelledby="conflict-title"
      aria-describedby="conflict-text"
      className="rise max-h-[calc(100dvh-32px)] w-[calc(100vw-32px)] max-w-md overflow-y-auto rounded-[22px] bg-card"
    >
      <div className="p-6">
        <h2 id="conflict-title" className="text-[1.375rem] leading-tight font-semibold">
          Der Stammbaum wurde inzwischen geändert
        </h2>
        <div id="conflict-text" className="mt-3 space-y-3">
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
                  ? "Übernimmst du sie, ersetzt dein Import den ganzen Stammbaum, auch alles, was inzwischen geändert wurde. Der jetzige Stand wird vorher gesichert."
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
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={() => onResolve("discardMine")}
            className="btn btn-quiet"
          >
            {fitting.length > 0 ? "Meine verwerfen" : "Neuen Stand anzeigen"}
          </button>
          {fitting.length > 0 && (
            <button
              type="button"
              onClick={() => onResolve("keepMine")}
              className="btn btn-primary"
            >
              Meine übernehmen
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
