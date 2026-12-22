// @vitest-environment node
import { describe, expect, it } from "vitest";
import { families, people } from "../src/data/sampleData.js";
import type { Person, Tree } from "../src/data/types.js";
import { parseSave } from "./tree.js";

const parse = (tree: unknown) => parseSave({ baseRevision: 0, tree });
const erika: Person = { id: "e", firstName: "Erika", lastName: "Muster" };
const uwe: Person = { id: "u", firstName: "Uwe", lastName: "Muster" };
const family = { id: "f", partnerIds: ["e"], childrenIds: ["u"] };

describe("parseSave", () => {
  it("accepts a real tree unchanged", () => {
    const tree: Tree = { people, families: [{ ...families[0], isPartnership: false }, ...families.slice(1)] };
    expect(parse(tree).tree).toEqual(tree);
  });

  it.each([
    ["an unknown field", { ...erika, isAdmin: true }],
    ["a missing name", { id: "e", firstName: "Erika" }],
    ["a number as a place", { ...erika, birthPlace: 5 }],
    ["an overlong name", { ...erika, firstName: "x".repeat(301) }],
    ["a script link", { ...erika, sources: [{ id: "s", title: "Quelle", url: "javascript:alert(1)" }] }],
    ["an embedded photo", { ...erika, photos: [{ id: "p", url: "data:image/png;base64,AA" }] }],
    ["an embedded web page", { ...erika, documents: [{ id: "d", title: "D", url: "data:text/html,x" }] }],
  ])("rejects %s without repeating the input", (_name, person) => {
    expect(() => parse({ people: [person], families: [] })).toThrow(/ungültige Angabe bei „tree\.people\.0/);
  });

  it.each([
    ["two people with one id", { people: [erika, erika], families: [] }],
    ["two families with one id", { people: [erika, uwe], families: [family, family] }],
    ["an unknown person in a family", { people: [erika], families: [family] }],
    ["a person as their own parent", { people: [erika, uwe], families: [{ ...family, childrenIds: ["e"] }] }],
    [
      "an ancestry loop",
      { people: [erika, uwe], families: [family, { id: "g", partnerIds: ["u"], childrenIds: ["e"] }] },
    ],
  ])("rejects %s", (_name, tree) => {
    expect(() => parse(tree)).toThrow("widersprechen sich");
  });

  // docs/decisions/0001: the whole tree must fit into one Vercel request.
  it("handles 1,000 detailed people well below Vercel's 4.5 MB", () => {
    const detailed = Array.from({ length: 1000 }, (_, i): Person => ({
      ...erika,
      id: `person-${crypto.randomUUID()}`,
      birthName: "Beispielname",
      gender: "female",
      birthDate: "1950-01-01",
      birthPlace: "Frankfurt am Main",
      deathDate: "2020-01-01",
      deathPlace: "Frankfurt am Main",
      biography: `${i} `.padEnd(800, "Lebenslauf "),
      sources: [{ id: `source-${i}`, title: "Geburtsurkunde", url: "https://example.com/urkunde", note: "Archiv" }],
    }));
    const chain = detailed.slice(1).map((p, i) => ({ id: `f${i}`, partnerIds: [detailed[i].id], childrenIds: [p.id] }));
    const body = JSON.stringify({ baseRevision: 0, tree: { people: detailed, families: chain } });
    expect(Buffer.byteLength(body)).toBeLessThan(2_000_000);
    expect(parseSave(JSON.parse(body)).tree.people).toHaveLength(1000);
  });
});
