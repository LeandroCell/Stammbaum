import type { Person } from "../../data/types";
import { formatYears } from "../../domain/lifespan";
import { Avatar } from "./Avatar";
import { GenderSign } from "./GenderSign";
import { nameOf } from "../../domain/names";

interface PersonRowProps {
  person: Person;
  // Shown after the years, such as "halb".
  note?: string;
  onSelect: (personId: string) => void;
}

// Someone in a list who can be chosen.
export function PersonRow({ person, note, onSelect }: PersonRowProps) {
  const details = [formatYears(person, new Date().getFullYear()), person.birthName && `geb. ${person.birthName}`, note];
  return (
    <button
      type="button"
      onClick={() => onSelect(person.id)}
      className="flex min-h-[56px] w-full items-center gap-3 rounded-[14px] px-2 py-1 text-left hover:bg-fill"
    >
      <Avatar person={person} className="h-[40px] w-[40px] text-[13px]" />
      <span className="min-w-0 flex-1">
        <span className="block break-words">
          {nameOf(person)}
        </span>
        <span className="flex items-center gap-[5px] text-[0.875rem] text-ink-2 tabular-nums">
          <GenderSign gender={person.gender} />
          <span className="min-w-0 break-words">{details.filter(Boolean).join(" · ")}</span>
        </span>
      </span>
    </button>
  );
}
