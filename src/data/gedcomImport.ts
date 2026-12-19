import { newId } from "../domain/editTree";
import { isWebLink } from "../domain/links";
import { fromGedcomDate } from "./gedcomDate";
import type { Family, Gender, Person, Source, Tree } from "./types";

// One line of the file with the lines below it that belong to it.
interface Entry {
  tag: string;
  xref?: string;
  value: string;
  children: Entry[];
}

export interface GedcomContent extends Tree {
  // What the tree has no place for, such as { Hochzeiten: 12 }.
  skipped: Record<string, number>;
}

const SKIPPED_TAGS: Record<string, string> = {
  MARR: "Hochzeiten",
  OBJE: "Bilder und Dateien",
  OCCU: "Berufe",
  RESI: "Wohnorte",
  BAPM: "Taufen",
  CHR: "Taufen",
  BURI: "Beerdigungen",
  EMIG: "Auswanderungen",
  IMMI: "Einwanderungen",
  RELI: "Konfessionen",
  EDUC: "Ausbildungen",
};

const MAX_TITLE = 300;

function readEntries(text: string): Entry[] {
  const root: Entry = { tag: "", value: "", children: [] };
  // The last entry on every level; index 0 holds the whole file.
  const path = [root];
  for (const line of text.replace(/^\ufeff/, "").split(/\r\n|\r|\n/)) {
    if (line.trim() === "") continue;
    const match = line.match(/^\s*(\d{1,2})\s+(?:@([^@]+)@\s+)?([A-Z_][A-Z0-9_]*)(?: (.*))?$/);
    const level = match ? Number(match[1]) : -1;
    if (!match || level >= path.length) {
      // Some programs break long notes without starting a proper line.
      while (/^CON[TC]$/.test(path[path.length - 1].tag)) path.pop();
      if (path.length > 1) path[path.length - 1].children.push({ tag: "CONT", value: line, children: [] });
      continue;
    }
    const entry: Entry = { tag: match[3], xref: match[2], value: match[4] ?? "", children: [] };
    path[level].children.push(entry);
    path.length = level + 1;
    path.push(entry);
  }
  return root.children;
}

const all = (entry: Entry | undefined, tag: string) => entry?.children.filter((child) => child.tag === tag) ?? [];
const first = (entry: Entry | undefined, tag: string) => all(entry, tag)[0] as Entry | undefined;
const unescape = (value: string) => value.replace(/@@/g, "@");
const pointerOf = (entry: Entry) => entry.value.trim().match(/^@([^@]+)@$/)?.[1];

function lineOf(entry: Entry | undefined): string | undefined {
  return (entry && unescape(entry.value).trim()) || undefined;
}

// With the lines that continue it: CONT starts a new one, CONC doesn't.
function textOf(entry: Entry): string {
  return entry.children.reduce((text, { tag, value }) => {
    if (tag === "CONT") return `${text}\n${unescape(value)}`;
    return tag === "CONC" ? text + unescape(value) : text;
  }, unescape(entry.value));
}

function splitName(raw: string): { firstName: string; lastName: string } {
  const name = unescape(raw).trim();
  // "Given /Surname/ Suffix". A slash inside the given names has no space before it.
  const match = name.match(/^(|.*?\s)\/(.*)\/(.*)$/) ?? name.match(/^(.*?)\/(.*)\/(.*)$/);
  if (!match) return { firstName: name, lastName: "" };
  const [given, surname, suffix] = match.slice(1).map((part) => part.trim());
  if (!given) return { firstName: suffix, lastName: surname };
  return { firstName: given, lastName: [surname, suffix].filter(Boolean).join(" ") };
}

function readNames(indi: Entry): Pick<Person, "firstName" | "lastName" | "birthName"> {
  const names = all(indi, "NAME");
  const typeOf = (name: Entry) => lineOf(first(name, "TYPE"))?.toLowerCase();
  const main = names[0] ? splitName(names[0].value) : { firstName: "", lastName: "" };

  const born = names.slice(1).find((name) => ["maiden", "birth"].includes(typeOf(name) ?? ""));
  if (born) return { ...main, birthName: splitName(born.value).lastName || undefined };

  // Usually the first name is the one given at birth. Some programs add the
  // married one as a second name, others in a field of their own.
  const married = names.slice(1).find((name) => typeOf(name) === "married");
  const ownField = lineOf(first(names[0], "_MARNM") ?? first(indi, "_MARNM"));
  const ownName = ownField?.includes("/") ? splitName(ownField).lastName : ownField?.replace(`${main.firstName} `, "");
  const marriedName = (married && splitName(married.value).lastName) || ownName;
  if (!marriedName || marriedName === main.lastName) return main;
  return { ...main, lastName: marriedName, birthName: main.lastName || undefined };
}

const GENDERS: Record<string, Gender | undefined> = { M: "male", F: "female", X: "other" };

function readEvent(event: Entry | undefined): { date?: string; place?: string } {
  const date = first(event, "DATE");
  return { date: date && fromGedcomDate(unescape(date.value)), place: lineOf(first(event, "PLAC")) };
}

export function parseGedcom(text: string): GedcomContent {
  const records = readEntries(text);

  // Every import gets new ids. The file's own numbers (I1, I2, …) would mean
  // someone else in the next file.
  const ids = new Map<string, string>();
  const byXref = new Map<string, Entry>();
  for (const { tag, xref } of records) {
    if (!xref || (tag !== "INDI" && tag !== "FAM")) continue;
    if (ids.has(xref)) throw new Error(`Die Datei enthält den Eintrag ${xref.slice(0, 20)} mehrfach.`);
    ids.set(xref, newId("gedcom"));
  }
  for (const record of records) if (record.xref) byXref.set(record.xref, record);

  const idsIn = (family: Entry, ...tags: string[]) =>
    family.children.filter(({ tag }) => tags.includes(tag)).flatMap((member) => ids.get(pointerOf(member) ?? "") ?? []);

  function readNotes(entry: Entry): string | undefined {
    const notes = all(entry, "NOTE").map((note) => textOf(byXref.get(pointerOf(note) ?? "") ?? note));
    return notes.filter((note) => note !== "").join("\n") || undefined;
  }

  function readSource(citation: Entry): Source | undefined {
    const record = byXref.get(pointerOf(citation) ?? "");
    const titled = record ? first(record, "TITL") : citation;
    const link = lineOf(first(citation, "_URL"));
    const title = (titled && textOf(titled).trim()) || link;
    if (!title) return undefined;
    const isLink = link !== undefined && isWebLink(link);
    const isLong = title.length > MAX_TITLE || title.includes("\n");
    const notes = [isLong && title, lineOf(first(citation, "PAGE")), !isLink && link, readNotes(citation)];
    return {
      id: newId("source"),
      title: isLong ? `${title.replace(/\s+/g, " ").slice(0, 100).trim()} …` : title,
      url: isLink ? link : undefined,
      note: notes.filter(Boolean).join("\n") || undefined,
    };
  }

  const people = records
    .filter(({ tag, xref }) => tag === "INDI" && xref)
    .map((indi): Person => {
      const birth = readEvent(first(indi, "BIRT"));
      const deathEntry = first(indi, "DEAT");
      const death = readEvent(deathEntry);
      // "Y" says that someone has died, though nobody knows when.
      const isOnlyKnownDead = lineOf(deathEntry) === "Y" && !death.date && !death.place;
      const sources = all(indi, "SOUR").flatMap((citation) => readSource(citation) ?? []);
      return {
        id: ids.get(indi.xref!)!,
        ...readNames(indi),
        gender: GENDERS[lineOf(first(indi, "SEX"))?.toUpperCase() ?? ""],
        birthDate: birth.date,
        birthPlace: birth.place,
        deathDate: isOnlyKnownDead ? "unbekannt" : death.date,
        deathPlace: death.place,
        biography: readNotes(indi),
        sources: sources.length > 0 ? sources : undefined,
      };
    });

  if (people.length === 0) {
    throw new Error("Keine Personen (INDI) in der GEDCOM-Datei gefunden.");
  }

  const known = new Set(people.map((p) => p.id));
  const families = records
    .filter(({ tag, xref }) => tag === "FAM" && xref)
    .map((fam): Family => {
      // Files can point to people they don't contain or name someone twice.
      const partnerIds = [...new Set(idsIn(fam, "HUSB", "WIFE"))].filter((id) => known.has(id)).slice(0, 2);
      const childrenIds = [...new Set(idsIn(fam, "CHIL"))].filter((id) => known.has(id) && !partnerIds.includes(id));
      // Without children, a couple that separated would vanish from the tree.
      const hasSeparated = first(fam, "DIV") && childrenIds.length > 0;
      return { id: ids.get(fam.xref!)!, partnerIds, childrenIds, ...(hasSeparated && { isPartnership: false }) };
    })
    .filter((family) => family.partnerIds.length + family.childrenIds.length > 1);

  const skipped: Record<string, number> = {};
  for (const record of records) {
    if (record.tag !== "INDI" && record.tag !== "FAM") continue;
    for (const { tag } of record.children) {
      const name = SKIPPED_TAGS[tag];
      if (name) skipped[name] = (skipped[name] ?? 0) + 1;
    }
  }

  return { people, families, skipped };
}
