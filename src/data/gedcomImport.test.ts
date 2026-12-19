import { describe, it, expect } from "vitest";
import { parseGedcom } from "./gedcomImport";

const SAMPLE_GEDCOM = `
0 HEAD
1 SOUR TestExport
0 @I1@ INDI
1 NAME Johann /Schmidt/
1 SEX M
1 BIRT
2 DATE 12 JAN 1930
2 PLAC Berlin
1 DEAT
2 DATE 3 MAR 2001
2 PLAC Hamburg
1 NOTE Ein Testeintrag.
2 CONT Zweite Zeile.
0 @I2@ INDI
1 NAME Maria /Schmidt/
1 SEX F
1 BIRT
2 DATE 1932
0 @I3@ INDI
1 NAME Klaus /Schmidt/
1 SEX M
1 FAMC @F1@
0 @F1@ FAM
1 HUSB @I1@
1 WIFE @I2@
1 CHIL @I3@
1 MARR
2 DATE JUN 1955
0 TRLR
`;

describe("parseGedcom", () => {
  const result = parseGedcom(SAMPLE_GEDCOM);
  const byName = new Map(result.people.map((p) => [p.firstName, p]));
  const idsOf = (...names: string[]) => names.map((name) => byName.get(name)!.id);

  it("parses every INDI record into a Person", () => {
    expect([...byName.keys()]).toEqual(["Johann", "Maria", "Klaus"]);
  });

  it("gives every import new ids", () => {
    const again = parseGedcom(SAMPLE_GEDCOM);
    const ids = [...result.people, ...again.people, ...result.families, ...again.families].map(({ id }) => id);
    expect(new Set(ids).size).toBe(8);
  });

  it("rejects a file that uses one number for two people", () => {
    expect(() => parseGedcom("0 @I1@ INDI\n0 @I1@ INDI")).toThrow("I1 mehrfach");
  });

  it("drops unknown and repeated family members", () => {
    const { families, people } = parseGedcom(
      "0 @I1@ INDI\n0 @I2@ INDI\n0 @F1@ FAM\n1 HUSB @I1@\n1 WIFE @I9@\n1 CHIL @I2@\n1 CHIL @I2@\n1 CHIL @I1@"
    );
    expect(families).toMatchObject([{ partnerIds: [people[0].id], childrenIds: [people[1].id] }]);
  });

  it("splits the GEDCOM 'Given /Surname/' name format", () => {
    const johann = byName.get("Johann")!;
    expect(johann.firstName).toBe("Johann");
    expect(johann.lastName).toBe("Schmidt");
  });

  it("maps SEX to gender", () => {
    expect(byName.get("Johann")?.gender).toBe("male");
    expect(byName.get("Maria")?.gender).toBe("female");
  });

  it("parses a full DD MON YYYY birth and death date plus place", () => {
    const johann = byName.get("Johann")!;
    expect(johann.birthDate).toBe("1930-01-12");
    expect(johann.birthPlace).toBe("Berlin");
    expect(johann.deathDate).toBe("2001-03-03");
    expect(johann.deathPlace).toBe("Hamburg");
  });

  it("parses a year-only date", () => {
    expect(byName.get("Maria")?.birthDate).toBe("1932");
  });

  it("joins NOTE and its CONT continuation lines into the biography", () => {
    expect(byName.get("Johann")?.biography).toBe("Ein Testeintrag.\nZweite Zeile.");
  });

  it("parses the FAM record's HUSB/WIFE into partnerIds and CHIL into childrenIds", () => {
    expect(result.families).toHaveLength(1);
    const family = result.families[0];
    expect(family.partnerIds).toEqual(idsOf("Johann", "Maria"));
    expect(family.childrenIds).toEqual(idsOf("Klaus"));
  });

  it("throws a clear error when the file has no INDI records", () => {
    expect(() => parseGedcom("0 HEAD\n1 SOUR Empty\n0 TRLR")).toThrow(/keine personen/i);
  });
});

describe("what other programs write", () => {
  const person = (...lines: string[]) => parseGedcom(["0 @I1@ INDI", ...lines].join("\n")).people[0];

  it.each([
    ["a maiden name as second name", ["1 NAME Anna /Müller/", "1 NAME Anna /Voß/", "2 TYPE maiden"]],
    ["a married name as second name", ["1 NAME Anna /Voß/", "2 TYPE birth", "1 NAME Anna /Müller/", "2 TYPE married"]],
    ["a field for the married name", ["1 NAME Anna /Voß/", "2 _MARNM Müller"]],
    ["a field with the full married name", ["1 NAME Anna /Voß/", "2 _MARNM Anna /Müller/"]],
    ["the same without slashes", ["1 NAME Anna /Voß/", "2 _MARNM Anna Müller"]],
  ])("reads %s", (_case, lines) => {
    expect(person(...lines)).toMatchObject({ firstName: "Anna", lastName: "Müller", birthName: "Voß" });
  });

  it.each([
    ["John /Smith/ Jr.", "John", "Smith Jr."],
    ["/Schmidt/ Johann", "Johann", "Schmidt"],
    ["Johann/Schmidt/", "Johann", "Schmidt"],
    ["A/B /C/", "A/B", "C"],
    ["Johann", "Johann", ""],
  ])("splits %s", (name, firstName, lastName) => {
    expect(person(`1 NAME ${name}`)).toMatchObject({ firstName, lastName });
  });

  it("joins long notes, keeping the spaces at the breaks", () => {
    const { biography } = person("1 NOTE Er war ", "2 CONC Tischler in Lü", "2 CONC beck.", "2 CONT", "2 CONT   Mail: a@@b.de");
    expect(biography).toBe("Er war Tischler in Lübeck.\n\n  Mail: a@b.de");
  });

  it("keeps notes that were broken without a proper line", () => {
    expect(person("1 NOTE Erste", "zweite Zeile", "3 Kinder", "2 CONT vierte", "fünfte").biography).toBe(
      "Erste\nzweite Zeile\n3 Kinder\nvierte\nfünfte"
    );
  });

  it("follows pointers to notes and sources", () => {
    const { biography, sources } = person(
      "1 NOTE @N1@", "1 SOUR @S1@", "2 PAGE Seite 4", "0 @N1@ NOTE Aus dem", "1 CONC  Archiv", "0 @S1@ SOUR", "1 TITL Kirchenbuch"
    );
    expect(biography).toBe("Aus dem Archiv");
    expect(sources).toMatchObject([{ title: "Kirchenbuch", note: "Seite 4" }]);
  });

  it("never turns a dangerous address into a link", () => {
    const { sources } = person("1 SOUR Archiv", "2 _URL javascript:alert(1)");
    expect(sources).toMatchObject([{ title: "Archiv", url: undefined, note: "javascript:alert(1)" }]);
  });

  it("knows that someone has died without a date", () => {
    expect(person("1 DEAT Y").deathDate).toBe("unbekannt");
    expect(person("1 DEAT").deathDate).toBeUndefined();
  });

  it("keeps parents who separated, and couples without children", () => {
    const people = [1, 2, 3].map((n) => `0 @I${n}@ INDI`).join("\n");
    const couple = "0 @F1@ FAM\n1 HUSB @I1@\n1 WIFE @I2@\n1 DIV Y";
    expect(parseGedcom(`${people}\n${couple}\n1 CHIL @I3@`).families[0].isPartnership).toBe(false);
    expect(parseGedcom(`${people}\n${couple}`).families[0]).not.toHaveProperty("isPartnership");
  });

  it("counts what the tree has no place for", () => {
    expect(parseGedcom(`${SAMPLE_GEDCOM.replace("0 TRLR", "")}0 @I9@ INDI\n1 OCCU Müller\n1 CHR\n1 BAPM`).skipped).toEqual({
      Hochzeiten: 1,
      Berufe: 1,
      Taufen: 2,
    });
  });

  it("counts whatever it doesn't know, wherever it stands", () => {
    const { skipped } = parseGedcom(
      [
        "0 @I1@ INDI", "1 NAME Eva /Alt/", "2 NICK Evi", "1 NAME Evchen //", "2 TYPE aka", "1 BIRT", "2 AGNC Standesamt", "1 BIRT", "1 _HOBBY Tanzen", "1 CHAN",
        "0 @I2@ INDI", "0 @I3@ INDI",
        "0 @F1@ FAM", "1 HUSB @I1@", "1 WIFE @I2@", "1 WIFE @I3@", "1 CHIL @I9@", "1 NOTE Zur Familie", "1 DIV",
        "0 @N5@ NOTE Niemandem zugeordnet",
      ].join("\n")
    );
    expect(skipped).toEqual({
      Spitznamen: 1,
      "weitere Namen": 1,
      "weitere Geburtsangaben": 1,
      "weitere Partner": 1,
      "Verweise ins Leere": 1,
      "Trennungen kinderloser Paare": 1,
      "Notizen und Quellen ohne Person": 1,
      "Sonstige Angaben": 3,
    });
  });

  it("skips nothing of its own export", async () => {
    const { people, families } = await import("./sampleData");
    const { exportGedcom } = await import("./gedcomExport");
    expect(parseGedcom(exportGedcom(people, families)).skipped).toEqual({});
  });

  it("takes over notes and sources of birth and death", () => {
    const { biography, sources, deathDate } = person(
      "1 BIRT", "2 NOTE Hausgeburt", "2 SOUR @S1@", "3 PAGE Seite 12,", "4 CONC  Zeile 4", "3 DATA", "4 TEXT Abschrift",
      "1 DEAT", "2 CAUS Fieber", "2 SOUR @S1@", "3 PAGE Seite 12, Zeile 4", "3 DATA", "4 TEXT Abschrift",
      "0 @S1@ SOUR", "1 ABBR Kirchenbuch", "1 AUTH Pfarrer Alt"
    );
    expect(biography).toBe("Zur Geburt: Hausgeburt\nTodesursache: Fieber");
    expect(deathDate).toBe("unbekannt");
    expect(sources).toMatchObject([{ title: "Kirchenbuch", note: "Pfarrer Alt\nSeite 12, Zeile 4\nAbschrift" }]);
    expect(sources).toHaveLength(1);
  });

  it("drops pointers to nothing instead of showing them", () => {
    const { biography, sources } = person("1 NOTE @N9@", "1 SOUR @S9@");
    expect([biography, sources]).toEqual([undefined, undefined]);
  });

  it.each([
    [["1 NAME", "2 GIVN Anna", "2 SURN Müller"]],
    [["1 NAME Anna Müller", "2 SURN Müller"]],
  ])("reads names from their parts: %j", (lines) => {
    expect(person(...lines)).toMatchObject({ firstName: "Anna", lastName: "Müller" });
  });

  it("never cuts an emoji in half or keeps the character 0", () => {
    const { sources, biography } = person(`1 SOUR ${"x".repeat(99)}${"👍".repeat(200)}`, "1 NOTE a\0b");
    expect(sources![0].title).toBe(`${"x".repeat(99)}👍 …`);
    expect(biography).toBe("ab");
  });

  describe("with several families", () => {
    const people = [1, 2, 3, 4].map((n) => `0 @I${n}@ INDI\n1 NAME P${n}`);

    it("joins a couple that stands in the file twice", () => {
      const twice = ["@F1@ FAM\n1 DIV Y\n1 CHIL @I3@", "@F2@ FAM\n1 CHIL @I4@"].map((f) => `0 ${f}\n1 HUSB @I1@\n1 WIFE @I2@`);
      const { families } = parseGedcom([...people, ...twice].join("\n"));
      expect(families).toHaveLength(1);
      expect(families[0].childrenIds).toHaveLength(2);
      expect(families[0]).not.toHaveProperty("isPartnership");
    });

    it("puts the birth family before the adoptive one", () => {
      const child = "0 @I5@ INDI\n1 FAMC @F1@\n2 PEDI adopted\n1 FAMC @F2@";
      const both = [1, 2].map((n) => `0 @F${n}@ FAM\n1 HUSB @I${n}@\n1 CHIL @I5@`);
      const tree = parseGedcom([...people, child, ...both].join("\n"));
      expect(tree.families.map(({ partnerIds }) => tree.people.find((p) => p.id === partnerIds[0])!.firstName)).toEqual(["P2", "P1"]);
    });

    it("believes a file that says there was no divorce", () => {
      const family = "0 @F1@ FAM\n1 HUSB @I1@\n1 WIFE @I2@\n1 CHIL @I3@\n1 DIV N";
      expect(parseGedcom([...people, family].join("\n")).families[0]).not.toHaveProperty("isPartnership");
    });
  });
});
