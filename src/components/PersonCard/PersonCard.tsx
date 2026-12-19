import { memo } from "react";
import type { Person } from "../../data/types";
import { formatYears } from "../../domain/lifespan";
import { Avatar } from "./Avatar";
import { GenderSign } from "./GenderSign";
import { nameOf } from "../../domain/names";

export const CARD_WIDTH = 196;
export const CARD_HEIGHT = 76;

interface PersonCardProps {
  person: Person;
  x: number;
  y: number;
  isSelected: boolean;
  currentYear: number;
  onSelect: (personId: string) => void;
}

export const PersonCard = memo(function PersonCard({
  person,
  x,
  y,
  isSelected,
  currentYear,
  onSelect,
}: PersonCardProps) {
  return (
    <button
      type="button"
      data-person-id={person.id}
      aria-pressed={isSelected}
      onClick={() => onSelect(person.id)}
      // All sizes in pixels: cards grow by zooming, not with the text size.
      className={`absolute grid grid-cols-[40px_1fr] content-center gap-x-[10px] rounded-[16px] bg-card px-[12px] text-left ${
        isSelected ? "ring-[2.5px] ring-accent" : "ring-1 ring-fill"
      }`}
      style={{ width: CARD_WIDTH, height: CARD_HEIGHT, left: x - CARD_WIDTH / 2, top: y - CARD_HEIGHT / 2 }}
    >
      <Avatar person={person} className="h-[40px] w-[40px] text-[13px]" />
      <span className="min-w-0 self-center leading-tight">
        <span className="block truncate text-[15px] font-medium">
          {nameOf(person)}
        </span>
        <span className="mt-[2px] flex items-center gap-[5px] text-[13px] text-ink-2 tabular-nums">
          <GenderSign gender={person.gender} />
          <span className="truncate">{formatYears(person, currentYear)}</span>
        </span>
      </span>
    </button>
  );
});
