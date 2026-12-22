import { useMemo, useState } from "react";
import { Crosshair, X } from "lucide-react";
import type { Person } from "../../data/types";
import { findYoungest, searchPeople, sortPeople, type PeopleOrder } from "../../domain/search";
import { Modal } from "../Modal/Modal";
import { PersonRow } from "../PersonCard/PersonRow";

interface PeopleDialogProps {
  people: Person[];
  onSelect: (personId: string) => void;
  onCenter: (personId: string) => void;
  onClose: () => void;
}

// Thousands of rows at once would take seconds to draw, and each may load a
// photo. Still more than the highest window shows: more follow on scrolling.
const ROWS_AT_ONCE = 50;

// Really everyone, also people no line connects to the tree on the screen.
export function PeopleDialog({ people, onSelect, onCenter, onClose }: PeopleDialogProps) {
  const [query, setQuery] = useState("");
  const [order, setOrder] = useState<PeopleOrder>("name");
  const [rowLimit, setRowLimit] = useState(ROWS_AT_ONCE);
  const sorted = useMemo(() => sortPeople(people, order), [people, order]);
  const youngest = useMemo(() => findYoungest(people), [people]);
  const found = useMemo(() => searchPeople(sorted, query), [sorted, query]);

  return (
    <Modal
      onDismiss={onClose}
      aria-labelledby="people-title"
      className="rise h-dvh max-h-none w-screen max-w-none bg-card sm:h-[80dvh] sm:w-full sm:max-w-lg sm:rounded-[22px] [container-type:size] [@media(max-height:560px)]:h-dvh"
    >
      {/* The head stays in place unless it would take most of the room,
          in a low window or with large text. */}
      <div
        className="h-full overflow-y-auto overscroll-contain [@container(min-height:35rem)]:scroll-pt-60"
        onScroll={({ currentTarget: { scrollTop, clientHeight, scrollHeight } }) => {
          const isNearEnd = scrollTop + 2 * clientHeight > scrollHeight;
          if (isNearEnd && rowLimit < found.length) setRowLimit(rowLimit + ROWS_AT_ONCE);
        }}
      >
        <div className="top-0 z-10 border-b border-fill bg-card px-5 pt-4 pb-3 [@container(min-height:35rem)]:sticky">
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
              onChange={(event) => {
                setQuery(event.target.value);
                setRowLimit(ROWS_AT_ONCE);
              }}
              autoComplete="off"
              spellCheck={false}
              className="field"
            />
          </label>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <p role="status" className="text-ink-2 tabular-nums">
              {found.length === people.length ? countPeople(people.length) : `${found.length} von ${people.length}`}
            </p>
            <label className="flex max-w-full flex-wrap items-center gap-x-2 text-ink-2">
              Sortieren
              <select
                value={order}
                onChange={(event) => setOrder(event.target.value as PeopleOrder)}
                className="field mt-0 w-auto max-w-full"
              >
                <option value="name">Nachname</option>
                <option value="birth">Geburtsjahr</option>
              </select>
            </label>
          </div>
        </div>
        <div className="p-3">
          {found.length === 0 && <p className="px-2 py-3 text-ink-2">Niemand gefunden</p>}
          {youngest && !query.trim() && (
            <button type="button" onClick={() => onCenter(youngest.id)} className="btn btn-quiet mb-2 w-full">
              <Crosshair size={18} strokeWidth={1.75} aria-hidden="true" />
              Jüngste Person
            </button>
          )}
          <ul>
            {found.slice(0, rowLimit).map((person) => (
              <li key={person.id}>
                <PersonRow person={person} onSelect={onSelect} />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Modal>
  );
}

export function countPeople(count: number): string {
  return count === 1 ? "1 Person" : `${count.toLocaleString("de-DE")} Personen`;
}
