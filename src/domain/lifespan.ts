import type { Person } from "../data/types";

// Without a date of death, someone born longer ago is no longer assumed alive.
const MAX_AGE = 110;

export interface Lifespan {
  from: number;
  // Missing when it isn't known how long the person lived.
  to?: number;
}

// Also finds it in "um 1890" or "12.03.1890".
export function yearOf(date?: string): number | undefined {
  const year = date?.match(/(?<!\d)\d{4}(?!\d)/)?.[0];
  return year ? Number(year) : undefined;
}

export function lifespanOf(person: Person, currentYear: number): Lifespan | undefined {
  const from = yearOf(person.birthDate);
  if (from === undefined) return undefined;
  const isAlive = !person.deathDate && !person.deathPlace && currentYear - from <= MAX_AGE;
  const to = yearOf(person.deathDate) ?? (isAlive ? currentYear : undefined);
  return { from, to: to === undefined ? undefined : Math.max(from, to) };
}

// Imports keep dates like "BET 1889 AND 1891", which are no calendar dates.
function asWritten(date?: string): string | undefined {
  return date?.trim().replace(/^\((.*)\)$/, "$1") || undefined;
}

// Just the year of a complete date; anything else stays as it was written.
function yearOrText(date?: string): string | undefined {
  return date?.match(/^(\d{4})(-\d{2}){0,2}$/)?.[1] ?? asWritten(date);
}

export function formatYears(person: Person, currentYear: number): string {
  const birth = yearOrText(person.birthDate);
  const death = yearOrText(person.deathDate);
  if (!birth) return death ? `? – ${death}` : "Jahre unbekannt";
  if (death) return `${birth} – ${death}`;
  return lifespanOf(person, currentYear)?.to === undefined ? `${birth} – ?` : birth;
}

function formatDate(date?: string): string | undefined {
  const [, year, month, day] = date?.match(/^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/) ?? [];
  if (!year) return asWritten(date) && `(${asWritten(date)})`;
  if (!month || !day) return year;
  const written = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day))).toLocaleDateString("de-DE", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  return `am ${written}`;
}

function formatEvent(event: string, date?: string, place?: string): string | undefined {
  const day = formatDate(date);
  if (!day && !place) return undefined;
  return [event, day, place && `in ${place}`].filter(Boolean).join(" ");
}

export function describeLife(person: Person): string[] {
  const birth = formatEvent("Geboren", person.birthDate, person.birthPlace);
  const death = formatEvent("Gestorben", person.deathDate, person.deathPlace);
  return [birth ?? "Geburt unbekannt", ...(death ? [death] : [])];
}
