import { Plus, Upload } from "lucide-react";

interface EmptyTreeProps {
  onAddPerson: () => void;
  onImport: () => void;
  isImporting: boolean;
}

export function EmptyTree({ onAddPerson, onImport, isImporting }: EmptyTreeProps) {
  return (
    <main
      tabIndex={-1}
      aria-label="Stammbaum"
      data-tree
      className="absolute inset-0 grid place-items-center overflow-y-auto px-6 pt-24 pb-10 outline-none"
    >
      <div className="flex max-w-sm flex-col items-center text-center">
        <h2 className="text-[1.375rem] leading-tight font-semibold">Noch ist niemand eingetragen</h2>
        <p className="mt-2 text-ink-2">
          Beginne mit einer Person und ergänze dann ihre Eltern, oder übernimm einen Stammbaum aus einem anderen Programm.
        </p>
        <div className="mt-6 flex w-full flex-col gap-2">
          <button type="button" onClick={onAddPerson} className="btn btn-primary">
            <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
            Erste Person anlegen
          </button>
          <button type="button" onClick={onImport} disabled={isImporting} className="btn btn-quiet">
            <Upload size={18} strokeWidth={1.75} aria-hidden="true" />
            GEDCOM importieren
          </button>
        </div>
      </div>
    </main>
  );
}
