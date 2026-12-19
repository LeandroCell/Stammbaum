import { orderParentsFatherFirst } from "./familyGraph";
import { toGedcomDate } from "./gedcomDate";
import type { Family, Person } from "./types";

// The standard allows 255 characters a line, including level and tag.
const MAX_TEXT = 200;
const SEX = { male: "M", female: "F", other: "X" };

const escape = (value: string) => value.replace(/@/g, "@@");

function line(level: number, tag: string, value?: string): string {
  return value ? `${level} ${tag} ${escape(value.replace(/\s*[\r\n]+\s*/g, " "))}` : `${level} ${tag}`;
}

// Where a long line may break: not beside a space, which some programs drop
// there, nor inside a character that takes two places.
function breakPoint(text: string): number {
  if (text.length <= MAX_TEXT) return text.length;
  for (let at = MAX_TEXT; at > MAX_TEXT / 2; at--) {
    if (/[^\s\ud800-\udbff]/.test(text[at - 1]) && /\S/.test(text[at])) return at;
  }
  return MAX_TEXT;
}

function textLines(level: number, tag: string, text: string): string[] {
  return text.split(/\r\n|\r|\n/).flatMap((paragraph, index) => {
    const lines: string[] = [];
    let rest = paragraph;
    do {
      const at = breakPoint(rest);
      const part = escape(rest.slice(0, at));
      const start = lines.length > 0 ? `${level + 1} CONC` : index > 0 ? `${level + 1} CONT` : `${level} ${tag}`;
      lines.push(part ? `${start} ${part}` : start);
      rest = rest.slice(at);
    } while (rest);
    return lines;
  });
}

// Calendars such as @#DJULIAN@ need their signs as they are.
function dateLine(date: string): string {
  const value = toGedcomDate(date);
  return value.startsWith("@#D") ? `2 DATE ${value}` : line(2, "DATE", value);
}

function eventLines(tag: string, date?: string, place?: string): string[] {
  if (!date && !place) return [];
  return [
    line(1, tag),
    ...(date ? [dateLine(date)] : []),
    ...(place ? [line(2, "PLAC", place)] : []),
  ];
}

// Photos and documents stay behind: the format only knows paths to files.
export function exportGedcom(people: Person[], families: Family[]): string {
  const peopleById = new Map(people.map((p) => [p.id, p]));
  const personXref = new Map(people.map((p, index) => [p.id, `@I${index + 1}@`]));
  const familyXref = new Map(families.map((f, index) => [f.id, `@F${index + 1}@`]));

  // A child's first family comes first, like everywhere else.
  const familiesOf = (key: "childrenIds" | "partnerIds") => {
    const xrefs = new Map<string, string[]>();
    for (const family of families) {
      for (const id of family[key]) xrefs.set(id, [...(xrefs.get(id) ?? []), familyXref.get(family.id)!]);
    }
    return xrefs;
  };
  const familiesAsChild = familiesOf("childrenIds");
  const familiesAsPartner = familiesOf("partnerIds");

  const lines = ["0 HEAD", "1 SOUR Stammbaum", "1 GEDC", "2 VERS 5.5.1", "2 FORM LINEAGE-LINKED", "1 CHAR UTF-8"];

  for (const person of people) {
    const { firstName, lastName, birthName, gender } = person;
    lines.push(`0 ${personXref.get(person.id)} INDI`, line(1, "NAME", `${firstName} /${lastName}/`));
    if (birthName) lines.push(line(1, "NAME", `${firstName} /${birthName}/`), line(2, "TYPE", "maiden"));
    if (gender) lines.push(line(1, "SEX", SEX[gender]));
    lines.push(
      ...eventLines("BIRT", person.birthDate, person.birthPlace),
      ...eventLines("DEAT", person.deathDate, person.deathPlace)
    );
    if (person.biography) lines.push(...textLines(1, "NOTE", person.biography));
    for (const { title, url, note } of person.sources ?? []) {
      lines.push(...textLines(1, "SOUR", title));
      if (url) lines.push(line(2, "_URL", url));
      if (note) lines.push(...textLines(2, "NOTE", note));
    }
    for (const xref of familiesAsChild.get(person.id) ?? []) lines.push(`1 FAMC ${xref}`);
    for (const xref of familiesAsPartner.get(person.id) ?? []) lines.push(`1 FAMS ${xref}`);
  }

  for (const family of families) {
    lines.push(`0 ${familyXref.get(family.id)} FAM`);
    const partners = orderParentsFatherFirst(family.partnerIds, peopleById);
    partners.forEach((id, index) => {
      const isWife = index === 1 || (partners.length === 1 && peopleById.get(id)?.gender === "female");
      lines.push(`1 ${isWife ? "WIFE" : "HUSB"} ${personXref.get(id)}`);
    });
    for (const id of family.childrenIds) lines.push(`1 CHIL ${personXref.get(id)}`);
    // The format has no word for parents who never were a couple.
    if (family.isPartnership === false) lines.push("1 DIV Y");
  }

  lines.push("0 TRLR");
  return `${lines.join("\n")}\n`;
}
