import { describe, it, expect } from "vitest";
import { exportGedcom } from "./gedcomExport";
import { parseGedcom } from "./gedcomImport";
import { people, families } from "./sampleData";
import type { Family, Person, Tree } from "./types";

describe("exportGedcom", () => {
  const output = exportGedcom(people, families);
  const outputLines = output.split("\n");

  it("starts with a valid GEDCOM header and ends with a trailer", () => {
    expect(outputLines[0]).toBe("0 HEAD");
    expect(outputLines).toContain("1 CHAR UTF-8");
    expect(output.trim().endsWith("0 TRLR")).toBe(true);
  });

  it("writes one INDI record per person with a NAME in 'Given /Surname/' form", () => {
    const indiCount = outputLines.filter((line) => / INDI$/.test(line)).length;
    expect(indiCount).toBe(people.length);
    expect(output).toContain("1 NAME Max /Berger/");
  });

  it("writes SEX, BIRT/DATE/PLAC, and DEAT/DATE/PLAC for a person with that data", () => {
    expect(output).toContain("1 SEX M");
    expect(output).toContain("2 DATE 12 MAR 1930");
    expect(output).toContain("2 PLAC München");
    expect(output).toContain("2 DATE 2 NOV 2005");
  });

  it("writes the biography as a NOTE", () => {
    expect(output).toContain("1 NOTE Mittelpunkt des Beispiel-Stammbaums.");
  });

  it("writes one FAM record per family with HUSB/WIFE/CHIL", () => {
    const famCount = outputLines.filter((line) => / FAM$/.test(line)).length;
    expect(famCount).toBe(families.length);
    expect(output).toMatch(/1 HUSB @I\d+@\n1 WIFE @I\d+@/);
  });

  it("cross-references FAMC/FAMS on the individual records", () => {
    // "me" is a child in fam-parents and a partner in fam-me — both
    // directions of the relationship should be present, not just the FAM
    // record's own HUSB/WIFE/CHIL.
    expect(output).toMatch(/1 FAMC @F\d+@/);
    expect(output).toMatch(/1 FAMS @F\d+@/);
  });

  it("round-trips through parseGedcom with the same person/family counts and names preserved", () => {
    const reimported = parseGedcom(output);
    expect(reimported.people).toHaveLength(people.length);
    expect(reimported.families).toHaveLength(families.length);

    const originalNames = people.map((p) => `${p.firstName} ${p.lastName}`).sort();
    const reimportedNames = reimported.people.map((p) => `${p.firstName} ${p.lastName}`).sort();
    expect(reimportedNames).toEqual(originalNames);
  });

  it("round-trips family structure by name (child count per family matches)", () => {
    const reimported = parseGedcom(output);
    const originalChildCounts = families.map((f) => f.childrenIds.length).sort();
    const reimportedChildCounts = reimported.families.map((f) => f.childrenIds.length).sort();
    expect(reimportedChildCounts).toEqual(originalChildCounts);
  });
});

// Without ids, which every import gives anew.
function comparable({ people, families }: Tree) {
  const position = new Map(people.map((p, index) => [p.id, index]));
  const positions = (ids: string[]) => ids.map((id) => position.get(id));
  return JSON.parse(
    JSON.stringify({
      people: people.map(({ id: _, photos: _photos, documents: _documents, sources, ...person }) => ({
        ...person,
        sources: sources?.map(({ id: _source, ...source }) => source),
      })),
      families: families.map(({ partnerIds, childrenIds, isPartnership }) => ({
        partners: positions(partnerIds).sort(),
        children: positions(childrenIds),
        isPartnership,
      })),
    })
  );
}
const roundTrip = (tree: Tree) => parseGedcom(exportGedcom(tree.people, tree.families));

describe("export and import again", () => {
  it("keeps the sample family", () => {
    expect(comparable(roundTrip({ people, families }))).toEqual(comparable({ people, families }));
  });

  it("keeps everything in many random trees", () => {
    let seed = 7;
    const below = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    const pick = <T,>(...options: T[]) => options[below(options.length)];
    const text = () =>
      pick("Über @ Feld/Wald", "Ø Ąż", "@I1@", "2 DATE 1890", "a".repeat(290), "O'Neill (der Ältere)", "Eva\u2028Maria", "👨‍👩‍👧 Müller");
    const long = () =>
      pick(undefined, "kurz", "Absatz 1\u2028Absatz 2\u2029", "x@y ".repeat(120) + "Ende", "👍".repeat(300), "eins\n\n  zwei  \n1 NAME drei\n" + "ö ".repeat(400) + ".");
    const date = () =>
      pick(undefined, "1890", "1890-05", "1890-05-03", "um 1890", "vor 1890-05", "nach 1890-05-03", "1889–1891", "ca. 1890", "unbekannt", "12.3.1890");
    for (let round = 0; round < 200; round++) {
      const people: Person[] = Array.from({ length: 1 + below(8) }, (_, i) => ({
        id: `p${i}`,
        firstName: pick("", text()),
        lastName: pick("", text()),
        birthName: pick(undefined, text()),
        gender: pick(undefined, "male", "female", "other"),
        birthDate: date(),
        birthPlace: pick(undefined, text()),
        deathDate: date(),
        deathPlace: pick(undefined, text()),
        biography: long(),
        sources: pick(undefined, [{ id: "s", title: text(), url: pick(undefined, "https://a.de/@x?y=1#z"), note: long() }]),
      }));
      const families: Family[] = Array.from({ length: below(5) }, (_, i) => {
        const [a, b, ...children] = people.map((p) => p.id).sort(() => below(3) - 1);
        const partnerIds = pick([a, b], [a], []).filter(Boolean);
        const childrenIds = children.slice(0, below(4));
        return { id: `f${i}`, partnerIds, childrenIds, ...(childrenIds.length > 0 && pick({}, { isPartnership: false as const })) };
      }).filter((family, index, all) => {
        // The import joins families of the same couple.
        const couple = (f: Family) => [...f.partnerIds].sort().join();
        const isFirst = family.partnerIds.length < 2 || all.findIndex((f) => couple(f) === couple(family)) === index;
        return isFirst && family.partnerIds.length + family.childrenIds.length > 1;
      });
      const tree = { people, families };
      expect(comparable(roundTrip(tree))).toEqual(comparable(tree));
    }
  });

  it("writes no line longer than the standard allows for notes", () => {
    const biography = "Lange Geschichte mit vielen Wörtern. ".repeat(50);
    const output = exportGedcom([{ id: "a", firstName: "A", lastName: "B", biography }], []);
    expect(Math.max(...output.split("\n").map((line) => line.length))).toBeLessThanOrEqual(255);
    expect(output).toContain("2 CONC ");
  });

  it("calls a mother without a partner a wife", () => {
    const mother = { id: "a", firstName: "A", lastName: "B", gender: "female" as const };
    const output = exportGedcom([mother, { ...mother, id: "b" }], [{ id: "f", partnerIds: ["a"], childrenIds: ["b"] }]);
    expect(output).toContain("1 WIFE @I1@");
    expect(output).not.toContain("HUSB");
  });
});
