import { useId, type ChangeEvent } from "react";

// Missing: nothing going on. Without an error: on its way.
export type UploadState = { error?: string } | undefined;

interface FileFieldProps {
  label: string;
  accept: string;
  state: UploadState;
  onPick: (file: File) => void;
}

export function FileField({ label, accept, state, onPick }: FileFieldProps) {
  const messageId = useId();
  const isUploading = state !== undefined && !state.error;

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file && !isUploading) onPick(file);
  }

  return (
    <div data-until-upload>
      <label className="label">
        {label}
        <input
          type="file"
          accept={accept}
          onChange={handleChange}
          // Not disabled while uploading: that would lose the focus.
          aria-disabled={isUploading}
          aria-invalid={Boolean(state?.error)}
          aria-describedby={messageId}
          className="field text-[0.875rem] file:mr-2 file:rounded-lg file:bg-fill file:px-2.5 file:py-0.5 file:font-medium"
        />
      </label>
      <p id={messageId} role="status" className={`text-[0.875rem] ${state?.error ? "text-danger" : "text-ink-2"}`}>
        {isUploading ? "Wird hochgeladen …" : state?.error}
      </p>
    </div>
  );
}
