import { useEffect, useState, type FocusEvent } from "react";
import type { Person } from "../../data/types";
import { yearOf } from "../../domain/lifespan";
import { searchPeople } from "../../domain/search";
import { nameOf } from "../../domain/names";

interface PersonPickerProps {
  label: string;
  people: Person[];
  value: string;
  onChange: (personId: string) => void;
  clearLabel: string;
}

const MAX_RESULTS = 50;

// At the end of a form, the list would open out of sight.
function bringIntoView(list: HTMLElement | null) {
  list?.scrollIntoView?.({ block: "nearest" });
}

export function personLabel(person: Person): string {
  const year = yearOf(person.birthDate);
  return year ? `${nameOf(person)} (${year})` : nameOf(person);
}

// ponytail: click/type-driven combobox, no arrow-key navigation of the
// result list — fine for a mouse/touch-first form, add keyboard nav if
// that turns out to matter for real usage.
export function PersonPicker({ label, people, value, onChange, clearLabel }: PersonPickerProps) {
  const [query, setQuery] = useState(() => {
    const person = people.find((p) => p.id === value);
    return person ? personLabel(person) : "";
  });
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const person = people.find((p) => p.id === value);
    setQuery(person ? personLabel(person) : "");
  }, [value, people]);

  const matches = searchPeople(people, query).slice(0, MAX_RESULTS);

  function selectPerson(personId: string) {
    onChange(personId);
    setIsOpen(false);
  }

  function handleBlur(event: FocusEvent<HTMLDivElement>) {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
    setIsOpen(false);
    // Revert to the current selection's label if what's typed doesn't
    // resolve to it anymore — the field must always reflect a real
    // selection (or none), never unattached free text.
    const person = people.find((p) => p.id === value);
    setQuery(person ? personLabel(person) : "");
  }

  return (
    <div className="relative" onBlur={handleBlur}>
      <label className="label">
        {label}
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          onClick={() => setIsOpen(true)}
          placeholder={clearLabel}
          className="field"
        />
      </label>

      {isOpen && (
        // Safari doesn't focus a button that is pressed. Without this, leaving
        // the field would close the list before the click arrives.
        <ul
          ref={bringIntoView}
          onMouseDown={(event) => event.preventDefault()}
          className="absolute z-30 mt-1 max-h-56 w-full overflow-y-auto rounded-2xl border border-line bg-card p-1 shadow-lg"
        >
          <li>
            <button
              type="button"
              onClick={() => selectPerson("")}
              className="btn w-full justify-start px-3 font-normal text-ink-2"
            >
              {clearLabel}
            </button>
          </li>
          {matches.map((person) => (
            <li key={person.id}>
              <button
                type="button"
                onClick={() => selectPerson(person.id)}
                className="btn w-full justify-start px-3 text-left font-normal"
              >
                {personLabel(person)}
              </button>
            </li>
          ))}
          {matches.length === 0 && <li className="px-3 py-3 text-ink-2">Keine Treffer</li>}
        </ul>
      )}
    </div>
  );
}
