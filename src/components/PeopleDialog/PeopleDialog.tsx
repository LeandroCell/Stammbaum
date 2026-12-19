import { useDeferredValue, useMemo, useState } from "react";
import { X } from "lucide-react";
import type { Person } from "../../data/types";
import { searchPeople, sortPeople, type PeopleOrder } from "../../domain/search";
import { Modal } from "../Modal/Modal";
import { PersonRow } from "../PersonCard/PersonRow";

interface PeopleDialogProps {
  people: Person[];
  onSelect: (personId: string) => void;
  onClose: () => void;
}

// Really everyone, also people no line connects to the tree on the screen.
export function PeopleDialog({ people, onSelect, onClose }: PeopleDialogProps) {
  const [query, setQuery] = useState("");
  const [order, setOrder] = useState<PeopleOrder>("name");
  // Typing stays smooth while a long list is drawn.
  const shownQuery = useDeferredValue(query);
  const sorted = useMemo(() => sortPeople(people, order), [people, order]);
  const found = useMemo(() => searchPeople(sorted, shownQuery), [sorted, shownQuery]);
  const rows = useMemo(
    () =>
      found.map((person) => (
        // The browser skips the rows outside the window.
        <li key={person.id} className="[contain-intrinsic-size:auto_56px] [content-visibility:auto]">
          <PersonRow person={person} onSelect={onSelect} />
        </li>
      )),
    [found, onSelect]
  );

  return (
    <Modal
      onDismiss={onClose}
      aria-labelledby="people-title"
      className="rise h-dvh max-h-none w-screen max-w-none bg-card sm:h-[80dvh] sm:w-full sm:max-w-lg sm:rounded-[22px]"
    >
      <div className="flex h-full flex-col">
        <div className="shrink-0 px-5 pt-4 pb-3">
          <div className="flex items-center justify-between gap-2">
            <h2 id="people-title" className="text-[1.375rem] leading-tight font-semibold">
              Alle Personen
            </h2>
            <button type="button" onClick={onClose} aria-label="Schließen" className="btn btn-icon -mr-2">
              <X size={18} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
          <label className="label mt-1">
            Name suchen
            <input
              data-autofocus
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              autoComplete="off"
              spellCheck={false}
              className="field"
            />
          </label>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <p role="status" className="text-ink-2 tabular-nums">
              {found.length === people.length ? countPeople(people.length) : `${found.length} von ${people.length}`}
            </p>
            <label className="flex items-center gap-2 text-ink-2">
              Sortieren
              <select
                value={order}
                onChange={(event) => setOrder(event.target.value as PeopleOrder)}
                className="field mt-0 w-auto"
              >
                <option value="name">Nachname</option>
                <option value="birth">Geburtsjahr</option>
              </select>
            </label>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-fill p-3">
          {found.length > 0 ? <ul>{rows}</ul> : <p className="px-2 py-3 text-ink-2">Niemand gefunden</p>}
        </div>
      </div>
    </Modal>
  );
}

export function countPeople(count: number): string {
  return count === 1 ? "1 Person" : `${count.toLocaleString("de-DE")} Personen`;
}
