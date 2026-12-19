import { describe, expect, it } from "vitest";
import type { Person } from "../data/types";
import { describeLife, formatYears, lifespanOf } from "./lifespan";

const person = (dates: Partial<Person>): Person => ({ id: "p", firstName: "A", lastName: "B", ...dates });

describe("lifespanOf", () => {
  it.each([
    ["a complete life", { birthDate: "1902-03-04", deathDate: "1979" }, { from: 1902, to: 1979 }],
    ["someone living", { birthDate: "1994" }, { from: 1994, to: 2026 }],
    ["someone who may just be alive", { birthDate: "1916" }, { from: 1916, to: 2026 }],
    ["an unknown death long ago", { birthDate: "1915" }, { from: 1915, to: undefined }],
    ["an unknown birth", { deathDate: "1979" }, undefined],
    ["a death without a year", { birthDate: "1994", deathDate: "(im Krieg)" }, { from: 1994, to: undefined }],
    ["a death with only a place", { birthDate: "1994", deathPlace: "Bonn" }, { from: 1994, to: undefined }],
    ["an approximate date", { birthDate: "um 1900" }, { from: 1900, to: undefined }],
    ["a date without a year", { birthDate: "im Winter" }, undefined],
    ["a death before the birth", { birthDate: "1950", deathDate: "1940" }, { from: 1950, to: 1950 }],
  ])("handles %s", (_case, dates, expected) => {
    expect(lifespanOf(person(dates), 2026)).toEqual(expected);
  });
});

describe("formatYears", () => {
  it.each([
    [{ birthDate: "1902-03-04", deathDate: "1979" }, "1902 – 1979"],
    [{ birthDate: "1994" }, "1994"],
    [{ birthDate: "1880" }, "1880 – ?"],
    [{ deathDate: "1979" }, "? – 1979"],
    [{ birthDate: "um 1900" }, "um 1900 – ?"],
    [{ birthDate: "um 1960" }, "um 1960"],
    [{ birthDate: "nach 1890-05-03", deathDate: "1950-01–1952" }, "nach 1890 – 1950–1952"],
    [{ birthDate: "12.03.1890", deathDate: "1950" }, "12.03.1890 – 1950"],
    [{ birthDate: "BET 1889 AND 1891", deathDate: "(im Krieg)" }, "BET 1889 AND 1891 – im Krieg"],
    [{}, "Jahre unbekannt"],
  ])("%j becomes %s", (dates, expected) => {
    expect(formatYears(person(dates), 2026)).toBe(expected);
  });
});

describe("describeLife", () => {
  it.each([
    [{ birthDate: "1994-05-14", birthPlace: "Lübeck" }, ["Geboren am 14. Mai 1994 in Lübeck"]],
    [{ birthDate: "1902", deathDate: "1979-01" }, ["Geboren 1902", "Gestorben im Januar 1979"]],
    [{ birthDate: "nach 1890-05" }, ["Geboren nach Mai 1890"]],
    [{ birthPlace: "Kiel", deathPlace: "Bonn" }, ["Geboren in Kiel", "Gestorben in Bonn"]],
    [
      { birthDate: "BET 1889 AND 1891", birthPlace: "Kiel", deathDate: "(im Krieg)" },
      ["Geboren (BET 1889 AND 1891) in Kiel", "Gestorben (im Krieg)"],
    ],
    [{ birthDate: "1890/91" }, ["Geboren (1890/91)"]],
    [{ birthDate: "um 1890", deathDate: "1950–1952" }, ["Geboren um 1890", "Gestorben zwischen 1950 und 1952"]],
    [{ birthDate: "vor 1890-05-03", birthPlace: "Kiel" }, ["Geboren vor dem 3. Mai 1890 in Kiel"]],
    [{}, ["Geburt unbekannt"]],
  ])("%j", (facts, expected) => {
    expect(describeLife(person(facts))).toEqual(expected);
  });
});
