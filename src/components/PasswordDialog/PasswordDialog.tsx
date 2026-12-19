import { useState, type FormEvent } from "react";
import { Modal } from "../Modal/Modal";

const MIN_LENGTH = 6;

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
    <Modal
      aria-labelledby="password-title"
      onDismiss={onClose}
      className="rise w-[calc(100vw-32px)] max-w-sm rounded-[22px] bg-card"
    >
      <div className="p-6">
        <h2 id="password-title" className="text-[1.375rem] font-semibold">
          Passwort ändern
        </h2>
        {status === "done" ? (
          <>
            <p role="status" className="mt-3">
              Das Passwort ist geändert. Andere Geräte sind jetzt abgemeldet.
            </p>
            <button
              type="button"
              autoFocus
              onClick={onClose}
              className="btn btn-primary mt-6 w-full"
            >
              Schließen
            </button>
          </>
        ) : (
          <form onSubmit={handleSubmit}>
            {fields.map(({ label, autoComplete, value, onChange }, index) => (
              <label key={label} className="label mt-4">
                {label}
                <input
                  type="password"
                  autoComplete={autoComplete}
                  required
                  data-autofocus={index === 0 || undefined}
                  value={value}
                  onChange={(e) => onChange(e.target.value)}
                  className="field"
                />
              </label>
            ))}
            {error && (
              <p role="alert" className="mt-3 text-danger">
                {error}
              </p>
            )}
            <div className="mt-6 flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="btn btn-quiet flex-auto"
              >
                Abbrechen
              </button>
              <button
                type="submit"
                disabled={status === "saving"}
                className="btn btn-primary flex-auto px-3"
              >
                {status === "saving" ? "Wird geändert …" : "Passwort ändern"}
              </button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
}
