// Dates are stored as "1890-05-03", "1890-05" or "1890", with "um", "vor" or
// "nach" in front, or as a range "1889–1891". Anything else is kept as it is.

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const WORDS: Record<string, string> = { ABT: "um", CAL: "um", EST: "um", BEF: "vor", AFT: "nach" };
const QUALIFIERS: Record<string, string> = { um: "ABT", vor: "BEF", nach: "AFT" };

function fromPlain(text: string): string | undefined {
  const [, day, monthName, year] = text.match(/^(?:(?:(\d{1,2}) )?([A-Z]{3}) )?(\d{4})$/i) ?? [];
  if (!year) return undefined;
  if (!monthName) return year;
  const month = MONTHS.indexOf(monthName.toUpperCase()) + 1;
  if (month === 0) return undefined;
  const yearAndMonth = `${year}-${String(month).padStart(2, "0")}`;
  if (!day) return yearAndMonth;
  const daysInMonth = new Date(Date.UTC(Number(year), month, 0)).getUTCDate();
  if (Number(day) < 1 || Number(day) > daysInMonth) return undefined;
  return `${yearAndMonth}-${day.padStart(2, "0")}`;
}

function toPlain(date: string): string | undefined {
  const [, year, month, day] = date.match(/^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/) ?? [];
  const plain = [day && String(Number(day)), month && MONTHS[Number(month) - 1], year].filter(Boolean).join(" ");
  // Also refuses months and days that don't exist.
  return fromPlain(plain) === date ? plain : undefined;
}

export function fromGedcomDate(raw: string): string | undefined {
  const text = raw.trim().replace(/\s+/g, " ").replace(/^@#DGREGORIAN@ /i, "");
  const phrase = text.match(/^\((.*)\)$/s)?.[1];
  if (phrase !== undefined) return phrase.trim() || undefined;

  const [, word, rest] = text.match(/^(ABT|CAL|EST|BEF|AFT)\.? (.+)$/i) ?? [];
  const approximate = rest && fromPlain(rest);
  if (approximate) return `${WORDS[word.toUpperCase()]} ${approximate}`;

  const [, from, to] = text.match(/^BET (.+) AND (.+)$/i) ?? text.match(/^FROM (.+) TO (.+)$/i) ?? [];
  const range = from && [fromPlain(from), fromPlain(to)];
  if (range && range[0] && range[1]) return range.join("–");

  return fromPlain(text) ?? (text || undefined);
}

export function toGedcomDate(date: string): string {
  const [, word, rest] = date.match(/^(um|vor|nach) (.+)$/) ?? [];
  const approximate = rest && toPlain(rest);
  if (approximate) return `${QUALIFIERS[word]} ${approximate}`;

  const ends = date.split("–").map(toPlain);
  if (ends.length === 2 && ends[0] && ends[1]) return `BET ${ends[0]} AND ${ends[1]}`;

  const plain = toPlain(date);
  if (plain) return plain;
  // Came from an import that way, so other programs know it.
  if (/^(@#D|INT |FROM |TO |BET |ABT |CAL |EST |BEF |AFT |\d{1,3}$|\d{4}\/\d{2}$)/.test(date)) return date;
  return `(${date})`;
}
