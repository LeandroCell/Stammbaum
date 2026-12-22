import { useId, type ChangeEvent } from "react";
import { Upload } from "lucide-react";

// Missing: nothing going on. Without an error: on its way.
export type UploadState = { error?: string } | undefined;

interface FileFieldProps {
  label: string;
  accept: string;
  hint?: string;
  state: UploadState;
  onPick: (file: File) => void;
}

export function FileField({ label, accept, hint, state, onPick }: FileFieldProps) {
  const messageId = useId();
  const isUploading = state !== undefined && !state.error;

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file && !isUploading) onPick(file);
  }

  return (
    // Level with the field beside it, which has its label above.
    <div data-until-upload className="sm:pt-6">
      <label className="btn relative w-full border border-line bg-card has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent">
        <Upload size={18} strokeWidth={1.75} aria-hidden="true" />
        {label}
        {/* Invisible above the button, because its own text can't be changed
            and gets cut off. Files can still be dropped on it. */}
        <input
          type="file"
          accept={accept}
          onChange={handleChange}
          // Not disabled while uploading: that would lose the focus.
          aria-disabled={isUploading}
          aria-invalid={Boolean(state?.error)}
          aria-describedby={messageId}
          className="absolute inset-0 cursor-pointer opacity-0 file:cursor-pointer"
        />
      </label>
      <p id={messageId} role="status" className={`mt-1 text-[0.875rem] ${state?.error ? "text-danger" : "text-ink-2"}`}>
        {isUploading ? "Wird hochgeladen …" : (state?.error ?? hint)}
      </p>
    </div>
  );
}
