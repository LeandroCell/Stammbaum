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

// Everything that is neither read nor listed here counts as "Sonstige Angaben".
const SKIPPED_NAMES: Record<string, string> = {
  MARR: "Hochzeiten",
  ENGA: "Verlobungen",
  OBJE: "Bilder und Dateien",
  OCCU: "Berufe",
  RESI: "Wohnorte",
  BAPM: "Taufen",
  CHR: "Taufen",
  BURI: "Beerdigungen",
  CREM: "Beerdigungen",
  EMIG: "Auswanderungen",
  IMMI: "Einwanderungen",
  RELI: "Konfessionen",
  EDUC: "Ausbildungen",
  NICK: "Spitznamen",
  BIRT: "weitere Geburtsangaben",
  DEAT: "weitere Sterbeangaben",
  NAME: "weitere Namen",
  REPO: "Fundorte von Quellen",
};
// Numbers and dates that only matter to the program that wrote them.
const TECHNICAL = new Set(
  "CHAN CREA RIN REFN RFN AFN UID EXID RESN SUBM ANCI DESI _UID _UPD _CREA TIME QUAY ADOP FAMC FAMS CONT CONC".split(" ")
);

const MAX_TITLE = 300;

function readEntries(text: string): Entry[] {
  const root: Entry = { tag: "", value: "", children: [] };
  // The last entry on every level; index 0 holds the whole file.
  const path = [root];
  // The database can't store the character 0.
  for (const line of text.replace(/^\ufeff|\0/g, "").split(/\r\n|\r|\n/)) {
    if (line.trim() === "") continue;
    const match = line.match(/^\s*(\d{1,2})\s+(?:@([^@]+)@\s+)?([A-Z_][A-Z0-9_]*)(?: ([^]*))?$/);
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

// With the lines that continue it: CONT starts a new one, CONC doesn't.
function textOf(entry: Entry): string {
  return entry.children.reduce((text, { tag, value }) => {
    if (tag === "CONT") return `${text}\n${unescape(value)}`;
    return tag === "CONC" ? text + unescape(value) : text;
  }, unescape(entry.value));
}

function lineOf(entry: Entry | undefined): string | undefined {
  return (entry && textOf(entry).replace(/\s*\n\s*/g, " ").trim()) || undefined;
}

function splitName(raw: string): { firstName: string; lastName: string } {
  const name = raw.trim();
  // "Given /Surname/ Suffix". A slash inside the given names has no space before it.
  const match = name.match(/^(|.*?\s)\/(.*)\/(.*)$/s) ?? name.match(/^(.*?)\/(.*)\/(.*)$/s);
  if (!match) return { firstName: name, lastName: "" };
  const [given, surname, suffix] = match.slice(1).map((part) => part.trim());
  if (!given) return { firstName: suffix, lastName: surname };
  return { firstName: given, lastName: [surname, suffix].filter(Boolean).join(" ") };
}

// Some files leave the line itself empty or without the slashes.
function nameIn(entry: Entry | undefined): { firstName: string; lastName: string } {
  const name = lineOf(entry) ?? "";
  const given = lineOf(first(entry, "GIVN"));
  const surname = lineOf(first(entry, "SURN"));
  if (name.includes("/") || (!given && !surname)) return splitName(name);
  const rest = surname && name.endsWith(surname) ? name.slice(0, -surname.length).trim() : name;
  return { firstName: given ?? rest, lastName: surname ?? "" };
}

// Marks the names it used.
function readNames(indi: Entry, used: Set<Entry>): Pick<Person, "firstName" | "lastName" | "birthName"> {
  const names = all(indi, "NAME");
  const typeOf = (name: Entry) => lineOf(first(name, "TYPE"))?.toLowerCase();
  const main = nameIn(names[0]);
  if (names[0]) used.add(names[0]);

  const born = names.slice(1).find((name) => ["maiden", "birth"].includes(typeOf(name) ?? ""));
  if (born) {
    used.add(born);
    return { ...main, birthName: nameIn(born).lastName || undefined };
  }

  // Usually the first name is the one given at birth. Some programs add the
  // married one as a second name, others in a field of their own.
  const married = names.slice(1).find((name) => typeOf(name) === "married");
  if (married) used.add(married);
  const ownField = lineOf(first(names[0], "_MARNM") ?? first(indi, "_MARNM"));
  const ownName = ownField?.includes("/") ? splitName(ownField).lastName : ownField?.replace(`${main.firstName} `, "");
  const marriedName = (married && nameIn(married).lastName) || ownName;
  if (!marriedName || marriedName === main.lastName) return main;
  return { ...main, lastName: marriedName, birthName: main.lastName || undefined };
}

const GENDERS: Record<string, Gender | undefined> = { M: "male", F: "female", X: "other" };

function readEvent(event: Entry | undefined): { date?: string; place?: string } {
  const date = first(event, "DATE");
  return { date: date && fromGedcomDate(lineOf(date) ?? ""), place: lineOf(first(event, "PLAC")) };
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

  const skipped: Record<string, number> = {};
  const skip = (name: string) => {
    skipped[name] = (skipped[name] ?? 0) + 1;
  };
  // Every entry that made it into the tree, so that the rest can be counted.
  const used = new Set<Entry>();
  const use = <T extends Entry | undefined>(entry: T): T => {
    if (entry) used.add(entry);
    return entry;
  };
  function countSkipped(entry: Entry) {
    for (const child of entry.children) {
      if (used.has(child)) countSkipped(child);
      else if (!TECHNICAL.has(child.tag)) skip(SKIPPED_NAMES[child.tag] ?? "Sonstige Angaben");
    }
  }

  // Follows a pointer. Undefined if the file lacks what it points to.
  const resolve = (entry: Entry): Entry | undefined => {
    const xref = pointerOf(use(entry));
    if (!xref) return entry;
    if (!byXref.has(xref)) skip("Verweise ins Leere");
    return use(byXref.get(xref));
  };

  function readNotes(entry: Entry | undefined): string[] {
    const notes = all(entry, "NOTE").flatMap((note) => resolve(note) ?? []);
    return notes.map(textOf).filter((note) => note.trim() !== "");
  }

  function readSource(citation: Entry): Source | undefined {
    const record = resolve(citation);
    if (!record) return undefined;
    const isRecord = record !== citation;
    const detail = (entry: Entry | undefined, tag: string) => {
      const found = use(first(entry, tag));
      return found && textOf(found).trim();
    };
    const link = lineOf(use(first(citation, "_URL")));
    const isLink = link !== undefined && isWebLink(link);
    const [name, author, short, publication] = ["TITL", "AUTH", "ABBR", "PUBL"].map((tag) =>
      isRecord ? detail(record, tag) : undefined
    );
    const title = name || short || author || publication || (isRecord ? undefined : textOf(citation).trim()) || link;
    const isLong = title && (title.length > MAX_TITLE || title.includes("\n"));
    const data = use(first(citation, "DATA"));
    const notes = [
      isLong && title,
      ...[author, short, publication].filter((part) => part !== title),
      detail(citation, "PAGE"),
      detail(data, "TEXT"),
      detail(citation, "TEXT"),
      isRecord && detail(record, "TEXT"),
      !isLink && link !== title && link,
      ...readNotes(citation),
      ...(isRecord ? readNotes(record) : []),
    ];
    const note = notes.filter(Boolean).join("\n") || undefined;
    if (!title && !note) return undefined;
    return {
      id: newId("source"),
      // By characters, because half an emoji can't be stored.
      title: isLong ? `${[...title.replace(/\s+/g, " ")].slice(0, 100).join("").trim()} …` : (title ?? "Quelle ohne Titel"),
      url: isLink ? link : undefined,
      note,
    };
  }

  // The same source often backs several facts.
  function readSources(entries: (Entry | undefined)[]): Source[] | undefined {
    const sources = entries.flatMap((entry) => all(entry, "SOUR")).flatMap((citation) => readSource(citation) ?? []);
    const unique = new Map(sources.map((source) => [JSON.stringify([source.title, source.url, source.note]), source]));
    return unique.size > 0 ? [...unique.values()] : undefined;
  }

  const people = records
    .filter(({ tag, xref }) => tag === "INDI" && xref)
    .map((indi): Person => {
      const names = readNames(indi, used);
      const [birthEntry, deathEntry] = [use(first(indi, "BIRT")), use(first(indi, "DEAT"))];
      for (const entry of [first(indi, "SEX"), first(indi, "_MARNM")]) use(entry);
      for (const name of all(indi, "NAME").filter((entry) => used.has(entry))) {
        for (const tag of ["GIVN", "SURN", "TYPE", "_MARNM"]) use(first(name, tag));
      }
      for (const event of [birthEntry, deathEntry]) for (const tag of ["DATE", "PLAC"]) use(first(event, tag));
      const birth = readEvent(birthEntry);
      const death = readEvent(deathEntry);
      // Without a date, "Y" or any detail still says that someone has died.
      const isOnlyKnownDead = (lineOf(deathEntry) === "Y" || deathEntry?.children.length) && !death.date && !death.place;
      const cause = lineOf(use(first(deathEntry, "CAUS")));
      const notes = [
        ...readNotes(indi),
        ...readNotes(birthEntry).map((note) => `Zur Geburt: ${note}`),
        ...(cause ? [`Todesursache: ${cause}`] : []),
        ...readNotes(deathEntry).map((note) => `Zum Tod: ${note}`),
      ];
      return {
        id: ids.get(indi.xref!)!,
        ...names,
        gender: GENDERS[lineOf(first(indi, "SEX"))?.toUpperCase() ?? ""],
        birthDate: birth.date,
        birthPlace: birth.place,
        deathDate: isOnlyKnownDead ? "unbekannt" : death.date,
        deathPlace: death.place,
        biography: notes.join("\n") || undefined,
        sources: readSources([indi, ...all(indi, "NAME").filter((entry) => used.has(entry)), birthEntry, deathEntry]),
      };
    });

  if (people.length === 0) {
    throw new Error("Keine Personen (INDI) in der GEDCOM-Datei gefunden.");
  }

  // Files can point to people they don't contain or name someone twice.
  const known = new Set(people.map((p) => p.id));
  const members = (family: Entry, ...tags: string[]) => {
    const found = family.children.filter(({ tag }) => tags.includes(tag)).map((member) => {
      const id = ids.get(pointerOf(use(member)) ?? "");
      if (!id || !known.has(id)) skip("Verweise ins Leere");
      return id;
    });
    return [...new Set(found)].filter((id): id is string => id !== undefined && known.has(id));
  };

  let families: Family[] = [];
  for (const fam of records.filter(({ tag, xref }) => tag === "FAM" && xref)) {
    const partners = members(fam, "HUSB", "WIFE");
    const partnerIds = partners.slice(0, 2);
    if (partners.length > 2) skip("weitere Partner");
    const childrenIds = members(fam, "CHIL").filter((id) => !partnerIds.includes(id));
    const divorce = use(first(fam, "DIV"));
    const hasSeparated = divorce !== undefined && lineOf(divorce) !== "N";
    families.push({ id: ids.get(fam.xref!)!, partnerIds, childrenIds, ...(hasSeparated && { isPartnership: false }) });
  }
  families = preferBirthFamilies(mergeCouples(families), records, ids).flatMap((family) => {
    if (family.partnerIds.length + family.childrenIds.length < 2) return [];
    if (family.isPartnership !== false || family.childrenIds.length > 0) return [family];
    // Without children, a couple that separated would vanish from the tree.
    skip("Trennungen kinderloser Paare");
    const { isPartnership: _, ...couple } = family;
    return [couple];
  });

  for (const record of records) {
    if (record.tag === "INDI" || record.tag === "FAM" || used.has(record)) countSkipped(record);
    else if (record.tag === "NOTE" || record.tag === "SOUR") skip("Notizen und Quellen ohne Person");
  }

  return { people, families, skipped };
}

// Couples who married twice, or stand in the file twice, are one family here.
function mergeCouples(families: Family[]): Family[] {
  const merged = new Map<string, Family>();
  for (const family of families) {
    const key = family.partnerIds.length === 2 ? [...family.partnerIds].sort().join(" ") : family.id;
    const same = merged.get(key);
    if (!same) {
      merged.set(key, family);
      continue;
    }
    const { isPartnership: _, ...rest } = same;
    const areSeparated = same.isPartnership === false && family.isPartnership === false;
    const childrenIds = [...new Set([...same.childrenIds, ...family.childrenIds])];
    merged.set(key, { ...rest, childrenIds, ...(areSeparated && { isPartnership: false }) });
  }
  return [...merged.values()];
}

// Someone's first family is the one shown. Adoptive and foster families only
// come first if the file knows no other.
function preferBirthFamilies(families: Family[], records: Entry[], ids: Map<string, string>): Family[] {
  const ordered = [...families];
  for (const indi of records.filter(({ tag }) => tag === "INDI")) {
    const links = all(indi, "FAMC");
    if (links.length < 2) continue;
    const isByBirth = (link: Entry) => !/adopt|foster|sealing/i.test(lineOf(first(link, "PEDI")) ?? "");
    const preferred = ordered.findIndex(({ id }) => id === ids.get(pointerOf(links.find(isByBirth) ?? links[0]) ?? ""));
    const shown = ordered.findIndex(({ childrenIds }) => childrenIds.includes(ids.get(indi.xref ?? "") ?? ""));
    if (shown === -1 || preferred <= shown) continue;
    ordered.splice(shown, 0, ...ordered.splice(preferred, 1));
  }
  return ordered;
}
