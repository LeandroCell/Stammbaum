import type { Person } from "../data/types";
import { yearOf } from "./lifespan";

const UMLAUTS: Record<string, string> = { ä: "ae", ö: "oe", ü: "ue" };

// "Müller" is found as "müller", "mueller" and "muller", and so is "Mueller".
function spellings(text: string): string[] {
  const lower = text.normalize("NFC").toLowerCase().replace(/ß/g, "ss");
  const withoutMarks = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "");
  return [withoutMarks(lower), withoutMarks(lower.replace(/[äöü]/g, (letter) => UMLAUTS[letter]))];
}

// Everyone whose names contain each of the words, or who was born that year.
export function searchPeople(people: Person[], query: string): Person[] {
  const words = query
    .split(/[\s()]+/)
    .filter(Boolean)
    .map(spellings);
  if (words.length === 0) return people;
  return people.filter((person) => {
    const { firstName, lastName, birthName = "", birthDate } = person;
    const text = spellings(`${firstName} ${lastName} ${birthName} ${yearOf(birthDate) ?? ""}`).join("\n");
    return words.every((word) => word.some((spelling) => text.includes(spelling)));
  });
}

// Whoever was born last, as far as the dates tell: "2016-08" counts as later
// than just "2016". Of twins, the first one.
export function findYoungest(people: Person[]): Person | undefined {
  let youngest: Person | undefined;
  let latest = "";
  for (const person of people) {
    const birth = person.birthDate?.match(/(?<!\d)\d{4}(?:-\d{2}){0,2}(?!\d)/)?.[0] ?? "";
    if (birth > latest) [youngest, latest] = [person, birth];
  }
  return youngest;
}

export type PeopleOrder = "name" | "birth";

const alphabet = new Intl.Collator("de");

function compareNames(a: Person, b: Person): number {
  return alphabet.compare(a.lastName, b.lastName) || alphabet.compare(a.firstName, b.firstName);
}

export function sortPeople(people: Person[], order: PeopleOrder): Person[] {
  if (order === "name") return [...people].sort(compareNames);
  const birth = (person: Person) => yearOf(person.birthDate) ?? Infinity;
  return [...people].sort((a, b) => (birth(a) === birth(b) ? compareNames(a, b) : birth(a) - birth(b)));
}
