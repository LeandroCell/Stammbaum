import type { Person } from "../data/types";

// Without a date of death, someone born longer ago is no longer assumed alive.
const MAX_AGE = 110;

export interface Lifespan {
  from: number;
  // Missing when it isn't known how long the person lived.
  to?: number;
}

export function yearOf(date?: string): number | undefined {
  const year = date?.match(/^\d{4}/)?.[0];
  return year ? Number(year) : undefined;
}

export function lifespanOf(person: Person, currentYear: number): Lifespan | undefined {
  const from = yearOf(person.birthDate);
  if (from === undefined) return undefined;
  const to = yearOf(person.deathDate) ?? (currentYear - from <= MAX_AGE ? currentYear : undefined);
  return { from, to: to === undefined ? undefined : Math.max(from, to) };
}

export function formatYears(person: Person, currentYear: number): string {
  const birth = yearOf(person.birthDate);
  const death = yearOf(person.deathDate);
  if (birth === undefined) return death === undefined ? "Jahre unbekannt" : `? – ${death}`;
  if (death !== undefined) return `${birth} – ${death}`;
  return lifespanOf(person, currentYear)?.to === undefined ? `${birth} – ?` : String(birth);
}

function formatDate(date?: string): string | undefined {
  const year = yearOf(date);
  if (year === undefined) return undefined;
  const [, month, day] = date!.split("-").map(Number);
  if (!month || !day) return String(year);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("de-DE", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function formatEvent(event: string, date?: string, place?: string): string | undefined {
  const day = formatDate(date);
  if (!day && !place) return undefined;
  return [event, day && (day.length > 4 ? `am ${day}` : day), place && `in ${place}`].filter(Boolean).join(" ");
}

export function describeLife(person: Person): string[] {
  const birth = formatEvent("Geboren", person.birthDate, person.birthPlace);
  const death = formatEvent("Gestorben", person.deathDate, person.deathPlace);
  return [birth ?? "Geburt unbekannt", ...(death ? [death] : [])];
}
