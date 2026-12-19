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

// Dates become years, also in "um 1890-05" or "1889–1891".
function yearOrText(date?: string): string | undefined {
  return asWritten(date)?.replace(/(?<!\d)(\d{4})-\d{2}(?:-\d{2})?(?!\d)/g, "$1");
}

export function formatYears(person: Person, currentYear: number): string {
  const birth = yearOrText(person.birthDate);
  const death = yearOrText(person.deathDate);
  if (!birth) return death ? `? – ${death}` : "Jahre unbekannt";
  if (death) return `${birth} – ${death}`;
  return lifespanOf(person, currentYear)?.to === undefined ? `${birth} – ?` : birth;
}

// "3. Mai 1890", "Mai 1890" or "1890", as far as the day is known.
function formatPlainDate(date: string): string | undefined {
  const [, year, month, day] = date.match(/^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/) ?? [];
  if (!year || !month) return year;
  return new Date(Date.UTC(Number(year), Number(month) - 1, Number(day ?? 1))).toLocaleDateString("de-DE", {
    day: day ? "numeric" : undefined,
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

// Reads on after "Geboren".
function formatDate(date?: string): string | undefined {
  const written = asWritten(date);
  if (!written) return undefined;
  const plain = formatPlainDate(written);
  if (plain) return /^\d{4}$/.test(plain) ? plain : `${/^\d/.test(plain) ? "am" : "im"} ${plain}`;
  const [, word, rest = ""] = written.match(/^(um|vor|nach) (.+)$/) ?? [];
  const approximate = formatPlainDate(rest);
  if (approximate) return `${word} ${word !== "um" && /^\d{1,2}\./.test(approximate) ? "dem " : ""}${approximate}`;
  const [from, to, ...more] = written.split("–").map(formatPlainDate);
  if (from && to && more.length === 0) return `zwischen ${from} und ${to}`;
  return `(${written})`;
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
