import { memo } from "react";
import type { Person } from "../../data/types";
import { formatYears, lifespanOf, type Lifespan } from "../../domain/lifespan";
import { Avatar } from "./Avatar";

export const CARD_WIDTH = 196;
export const CARD_HEIGHT = 76;

interface PersonCardProps {
  person: Person;
  x: number;
  y: number;
  isSelected: boolean;
  // Whether the person is on the highlighted line of descent.
  isOnLine: boolean;
  // The years the life line covers, the same for every card.
  firstYear: number;
  currentYear: number;
  onSelect: (personId: string) => void;
}

export const PersonCard = memo(function PersonCard({
  person,
  x,
  y,
  isSelected,
  isOnLine,
  firstYear,
  currentYear,
  onSelect,
}: PersonCardProps) {
  const lifespan = lifespanOf(person, currentYear);
  return (
    <button
      type="button"
      data-person-id={person.id}
      aria-pressed={isSelected}
      onClick={() => onSelect(person.id)}
      // All sizes in pixels: cards grow by zooming, not with the text size.
      className={`absolute grid grid-cols-[40px_1fr] content-center gap-x-[10px] gap-y-[6px] rounded-[16px] bg-card px-[12px] text-left ${
        isSelected ? "ring-[2.5px] ring-accent" : "ring-1 ring-fill"
      }`}
      style={{ width: CARD_WIDTH, height: CARD_HEIGHT, left: x - CARD_WIDTH / 2, top: y - CARD_HEIGHT / 2 }}
    >
      <Avatar person={person} className="h-[40px] w-[40px] text-[13px]" />
      <span className="min-w-0 self-center leading-tight">
        <span className="block truncate text-[15px] font-medium">
          {person.firstName} {person.lastName}
        </span>
        <span className="block truncate text-[13px] text-ink-2 tabular-nums">
          {formatYears(person, currentYear)}
        </span>
      </span>
      {lifespan && (
        <LifeLine lifespan={lifespan} firstYear={firstYear} lastYear={currentYear} isOnLine={isOnLine || isSelected} />
      )}
    </button>
  );
});

interface LifeLineProps {
  lifespan: Lifespan;
  firstYear: number;
  lastYear: number;
  isOnLine: boolean;
}

// Birth to death on a time axis all cards share, so that one can see who
// lived at the same time. A dot alone marks a birth with unknown death.
function LifeLine({ lifespan, firstYear, lastYear, isOnLine }: LifeLineProps) {
  const range = Math.max(lastYear - firstYear, 1);
  const percent = (year: number) => Math.min(Math.max(((year - firstYear) / range) * 100, 0), 100);
  const start = percent(lifespan.from);
  const width = lifespan.to === undefined ? 0 : percent(lifespan.to) - start;
  return (
    <span aria-hidden="true" data-testid="life-line" className="relative col-span-2 h-[3px] rounded-full bg-fill">
      <span
        className={`absolute inset-y-0 min-w-[3px] rounded-full ${isOnLine ? "bg-accent" : "bg-line"}`}
        style={{ left: `min(${start}%, calc(100% - 3px))`, width: `${width}%` }}
      />
    </span>
  );
}
