import type { ImportPreview } from "../../data/useFamilyData";
import type { Person } from "../../data/types";
import { yearOf } from "../../domain/lifespan";
import { Modal } from "../Modal/Modal";
import { countPeople } from "../PeopleDialog/PeopleDialog";

interface ImportDialogProps {
  preview: ImportPreview;
  // How many people the import would replace.
  currentCount: number;
  onExport: () => void;
  onImport: () => void;
  onCancel: () => void;
}

const MAX_NAMES = 5;

function describeBirths(people: Person[]): string | undefined {
  const years = people.flatMap((person) => yearOf(person.birthDate) ?? []);
  if (years.length === 0) return undefined;
  const [from, to] = [Math.min(...years), Math.max(...years)];
  return from === to ? `geboren ${from}` : `geboren zwischen ${from} und ${to}`;
}

export function ImportDialog({ preview, currentCount, onExport, onImport, onCancel }: ImportDialogProps) {
  const { people, families } = preview.tree;
  const skipped = Object.entries(preview.skipped).map(([name, count]) => `${name} (${count})`);
  const names = people.slice(0, MAX_NAMES).map(({ firstName, lastName }) => `${firstName} ${lastName}`.trim() || "ohne Namen");
  const isEmpty = currentCount === 0;
  return (
    <Modal
      role="alertdialog"
      aria-labelledby="import-title"
      aria-describedby="import-text"
      onDismiss={onCancel}
      className="rise max-h-[calc(100dvh-32px)] w-[calc(100vw-32px)] max-w-md overflow-y-auto rounded-[22px] bg-card"
    >
      <div className="p-6">
        <h2 id="import-title" className="text-[1.375rem] leading-tight font-semibold">
          {isEmpty ? "Stammbaum importieren?" : "Stammbaum ersetzen?"}
        </h2>
        <div id="import-text" className="mt-3 space-y-3 [overflow-wrap:anywhere]">
          <p>
            In „{preview.fileName}“ {people.length === 1 ? "ist" : "sind"}{" "}
            <strong className="font-semibold">{countPeople(people.length)}</strong>
            {families.length > 0 && ` in ${families.length === 1 ? "1 Familie" : `${families.length} Familien`}`}
            {describeBirths(people) && `, ${describeBirths(people)}`}.
          </p>
          <p className="text-ink-2">
            {names.join(", ")}
            {people.length > MAX_NAMES && " und weitere"}
          </p>
          {skipped.length > 0 && <p>Nicht übernommen werden: {skipped.join(", ")}.</p>}
          {!isEmpty && (
            <p>
              Dein jetziger Stammbaum mit {countPeople(currentCount)} wird dabei vollständig ersetzt, für alle, die ihn
              nutzen. Das lässt sich nicht rückgängig machen. Sichere ihn vorher, wenn du ihn noch brauchst; Bilder und
              Dokumente sind in der Sicherung nicht enthalten.
            </p>
          )}
        </div>
        <div className="mt-6 flex flex-col gap-2">
          {!isEmpty && (
            <button type="button" onClick={onExport} className="btn btn-quiet">
              Jetzigen Stammbaum sichern
            </button>
          )}
          <button type="button" onClick={onImport} className={`btn ${isEmpty ? "btn-primary" : "btn-danger"}`}>
            {isEmpty ? "Importieren" : "Stammbaum ersetzen"}
          </button>
          <button type="button" onClick={onCancel} className="btn btn-quiet">
            Abbrechen
          </button>
        </div>
      </div>
    </Modal>
  );
}
