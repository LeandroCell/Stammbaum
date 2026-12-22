import { useCallback, useEffect, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import type { Snapshot } from "../../data/types";
import { Modal } from "../Modal/Modal";
import { countPeople } from "../PeopleDialog/PeopleDialog";

interface SnapshotsDialogProps {
  // How many people restoring would replace.
  currentCount: number;
  // All three reject with a message for the user.
  onLoad: () => Promise<Snapshot[]>;
  onRestore: (snapshotId: number) => Promise<void>;
  onDeleteAll: () => Promise<void>;
  onClose: () => void;
}

const dateFormat = new Intl.DateTimeFormat("de-DE", { dateStyle: "long", timeStyle: "short" });
const dateOf = ({ savedAt }: Snapshot) => dateFormat.format(new Date(savedAt));

export function SnapshotsDialog({ currentCount, onLoad, onRestore, onDeleteAll, onClose }: SnapshotsDialogProps) {
  const [snapshots, setSnapshots] = useState<Snapshot[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [chosen, setChosen] = useState<Snapshot | "all" | null>(null);

  const load = useCallback(() => {
    setError(null);
    onLoad().then(setSnapshots, (err: Error) => setError(err.message));
  }, [onLoad]);
  useEffect(load, [load]);

  function closeConfirmation() {
    setChosen(null);
    load();
  }

  return (
    <>
      <Modal
        aria-labelledby="snapshots-title"
        onDismiss={onClose}
        className="rise max-h-[calc(100dvh-32px)] w-[calc(100vw-32px)] max-w-md overflow-y-auto rounded-[22px] bg-card"
      >
        <div className="px-6 pt-4 pb-3">
          <div className="flex items-center justify-between gap-2">
            <h2 id="snapshots-title" className="text-[1.375rem] leading-tight font-semibold">
              Ältere Stände
            </h2>
            <button type="button" onClick={onClose} aria-label="Schließen" className="btn btn-icon -mr-3">
              <X size={18} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
          <p className="mt-1 text-ink-2">
            Gesichert wird vor jedem Import und beim Bearbeiten etwa alle 15 Minuten. Die letzten 50 Stände bleiben.
          </p>
        </div>
        {error ? (
          <div role="alert" className="px-6 pb-6">
            <p className="text-danger">{error}</p>
            <button type="button" onClick={load} className="btn btn-quiet mt-3">
              Erneut versuchen
            </button>
          </div>
        ) : (
          <p role="status" className={snapshots?.length ? "sr-only" : "px-6 pb-6"}>
            {!snapshots ? "Wird geladen …" : snapshots.length === 0 ? "Noch kein Stand gesichert" : ""}
          </p>
        )}
        {!error && snapshots && snapshots.length > 0 && (
          <>
            <ul className="px-3">
              {snapshots.map((snapshot) => (
                <li key={snapshot.id}>
                  <button
                    type="button"
                    onClick={() => setChosen(snapshot)}
                    className="btn w-full justify-start px-3 py-2 text-left font-normal"
                  >
                    <span className="min-w-0 [overflow-wrap:anywhere]">
                      {dateOf(snapshot)}
                      <span className="block text-[0.875rem] text-ink-2">
                        {snapshot.savedBy && `${snapshot.savedBy}, `}
                        {countPeople(snapshot.peopleCount)}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="px-3 pt-2 pb-3">
              <button type="button" onClick={() => setChosen("all")} className="btn btn-danger px-3">
                Alle älteren Stände löschen
              </button>
            </div>
          </>
        )}
      </Modal>

      {chosen === "all" && (
        <ConfirmDialog
          title="Alle älteren Stände löschen?"
          action="Endgültig löschen"
          busyAction="Wird gelöscht …"
          isDestructive
          onConfirm={async () => {
            await onDeleteAll();
            closeConfirmation();
          }}
          onCancel={closeConfirmation}
        >
          <p>
            Danach lässt sich kein früherer Stand mehr wiederherstellen, auch nicht für andere. Bilder und Dokumente, die
            nur dort noch vorkommen, werden mit gelöscht. Das lässt sich nicht rückgängig machen.
          </p>
          <p className="text-ink-2">Der jetzige Stammbaum bleibt, wie er ist.</p>
        </ConfirmDialog>
      )}

      {chosen && chosen !== "all" && (
        <ConfirmDialog
          title="Diesen Stand wiederherstellen?"
          action="Wiederherstellen"
          busyAction="Wird wiederhergestellt …"
          onConfirm={async () => {
            await onRestore(chosen.id);
            onClose();
          }}
          onCancel={closeConfirmation}
        >
          <p>
            Der Stand vom {dateOf(chosen)} mit {countPeople(chosen.peopleCount)} ersetzt den jetzigen Stammbaum mit{" "}
            {countPeople(currentCount)}, für alle, die ihn nutzen.
          </p>
          <p className="text-ink-2">Der jetzige Stammbaum wird vorher gesichert. Du kannst also wieder zurück.</p>
        </ConfirmDialog>
      )}
    </>
  );
}

interface ConfirmDialogProps {
  title: string;
  action: string;
  busyAction: string;
  isDestructive?: boolean;
  children: ReactNode;
  // Rejects with a message for the user.
  onConfirm: () => Promise<void>;
  onCancel: () => void;
}

function ConfirmDialog({ title, action, busyAction, isDestructive, children, onConfirm, onCancel }: ConfirmDialogProps) {
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    if (isBusy) return;
    setIsBusy(true);
    setError(null);
    try {
      await onConfirm();
    } catch (err) {
      setError((err as Error).message);
      setIsBusy(false);
    }
  }

  return (
    <Modal
      role="alertdialog"
      aria-labelledby="confirm-title"
      aria-describedby="confirm-text"
      // Nobody should edit a tree that is about to be replaced.
      onDismiss={isBusy ? undefined : onCancel}
      className="rise max-h-[calc(100dvh-32px)] w-[calc(100vw-32px)] max-w-md overflow-y-auto rounded-[22px] bg-card"
    >
      <div className="p-6">
        <h2 id="confirm-title" className="text-[1.375rem] leading-tight font-semibold">
          {title}
        </h2>
        <div id="confirm-text" className="mt-3 space-y-3">
          {children}
        </div>
        {error && (
          <p role="alert" className="mt-3 text-danger">
            {error}
          </p>
        )}
        <div className="mt-6 flex flex-col gap-2">
          {/* Not disabled while busy: that would lose the focus. */}
          <button type="button" onClick={confirm} aria-disabled={isBusy} className={`btn ${isDestructive ? "btn-danger" : "btn-primary"}`}>
            {isBusy ? busyAction : action}
          </button>
          <button type="button" onClick={onCancel} disabled={isBusy} className="btn btn-quiet">
            Abbrechen
          </button>
        </div>
      </div>
    </Modal>
  );
}
