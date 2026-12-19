import { useState, type FormEvent } from "react";

const MIN_LENGTH = 12;

interface PasswordDialogProps {
  // Rejects with a message for the user when the change fails.
  onSubmit: (currentPassword: string, newPassword: string) => Promise<void>;
  onClose: () => void;
}

export function PasswordDialog({ onSubmit, onClose }: PasswordDialogProps) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeated, setRepeated] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<"editing" | "saving" | "done">("editing");

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (next.length < MIN_LENGTH) return setError(`Das neue Passwort braucht mindestens ${MIN_LENGTH} Zeichen.`);
    if (next !== repeated) return setError("Die neuen Passwörter stimmen nicht überein.");
    setError(null);
    setStatus("saving");
    try {
      await onSubmit(current, next);
      setStatus("done");
    } catch (err) {
      setError((err as Error).message);
      setStatus("editing");
    }
  }

  const fields = [
    { label: "Aktuelles Passwort", autoComplete: "current-password", value: current, onChange: setCurrent },
    { label: "Neues Passwort", autoComplete: "new-password", value: next, onChange: setNext },
    { label: "Neues Passwort wiederholen", autoComplete: "new-password", value: repeated, onChange: setRepeated },
  ];

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-900/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="password-title"
        className="w-full max-w-sm rounded-lg bg-white p-6 shadow-xl"
      >
        <h2 id="password-title" className="text-lg font-semibold text-slate-900">
          Passwort ändern
        </h2>
        {status === "done" ? (
          <>
            <p role="status" className="mt-4 text-sm text-slate-700">
              Das Passwort ist geändert. Andere Geräte sind jetzt abgemeldet.
            </p>
            <button
              type="button"
              autoFocus
              onClick={onClose}
              className="mt-4 rounded-md bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-700"
            >
              Schließen
            </button>
          </>
        ) : (
          <form onSubmit={handleSubmit}>
            {fields.map(({ label, autoComplete, value, onChange }, index) => (
              <label key={label} className="mt-4 block text-sm text-slate-700">
                {label}
                <input
                  type="password"
                  autoComplete={autoComplete}
                  required
                  autoFocus={index === 0}
                  value={value}
                  onChange={(e) => onChange(e.target.value)}
                  className="mt-1 w-full rounded border border-slate-300 px-2 py-1"
                />
              </label>
            ))}
            {error && (
              <p role="alert" className="mt-2 text-sm text-red-700">
                {error}
              </p>
            )}
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Abbrechen
              </button>
              <button
                type="submit"
                disabled={status === "saving"}
                className="rounded-md bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
              >
                {status === "saving" ? "Wird geändert …" : "Passwort ändern"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
