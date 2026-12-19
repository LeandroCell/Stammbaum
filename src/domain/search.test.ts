import { describe, expect, it } from "vitest";
import type { Person } from "../data/types";
import { searchPeople, sortPeople } from "./search";

const person = (firstName: string, lastName: string, more: Partial<Person> = {}): Person => ({
  id: `${firstName} ${lastName}`,
  firstName,
  lastName,
  ...more,
});
const people = [
  person("Jörg", "Müller", { birthDate: "1950-02-01" }),
  person("Anna", "Mueller", { birthName: "Voß" }),
  person("René", "Berger", { birthDate: "1920" }),
  person("Zoe", "Ärmel", { birthDate: "um 1800" }),
];
const found = (query: string) => searchPeople(people, query).map((p) => p.firstName);

describe("searchPeople", () => {
  it.each([
    ["müller", ["Jörg", "Anna"]],
    ["MUELLER", ["Jörg", "Anna"]],
    ["muller", ["Jörg"]],
    ["jorg", ["Jörg"]],
    ["rene", ["René"]],
    ["voss", ["Anna"]],
    ["Voß", ["Anna"]],
    ["berger rené", ["René"]],
    ["berger anna", []],
    ["1950", ["Jörg"]],
    ["  ", ["Jörg", "Anna", "René", "Zoe"]],
  ])("%s", (query, expected) => {
    expect(found(query)).toEqual(expected);
  });

  it("finds an umlaut typed as letter and mark, as on a Mac", () => {
    expect(found("Mu\u0308ller")).toEqual(["Jörg", "Anna"]);
  });
});

describe("sortPeople", () => {
  it("sorts by last name in German order, then by first name", () => {
    expect(sortPeople(people, "name").map((p) => p.lastName)).toEqual(["Ärmel", "Berger", "Mueller", "Müller"]);
  });

  it("sorts by birth, unknown ones last", () => {
    expect(sortPeople(people, "birth").map((p) => p.firstName)).toEqual(["Zoe", "René", "Jörg", "Anna"]);
  });
});
