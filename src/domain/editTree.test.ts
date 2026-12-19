import { describe, expect, it } from "vitest";
import { families, people } from "../data/sampleData";
import type { Tree } from "../data/types";
import { deletePerson, parentsOf, partnersOf, savePerson, TreeError } from "./editTree";

const tree: Tree = { people, families };
const namesOf = (ids: (string | undefined)[]) => ids.map((id) => id ?? "");
const add = (base: Tree, id: string, links: Partial<Parameters<typeof savePerson>[1]> = {}) =>
  savePerson(base, { id, isNew: true, fields: { firstName: id, lastName: "Neu" }, ...links });

describe("partnerships", () => {
  it("never costs a child its parents when a partnership ends", () => {
    const edited = savePerson(tree, { id: "me", removedPartnerIds: ["partner"] });
    expect(partnersOf(edited, "me")).toEqual([]);
    expect(partnersOf(edited, "partner")).toEqual([]);
    expect(parentsOf(edited, "child1")).toEqual({ fatherId: "me", motherId: "partner" });
  });

  it("can be renewed without losing or doubling the family", () => {
    const ended = savePerson(tree, { id: "me", removedPartnerIds: ["partner"] });
    const renewed = savePerson(ended, { id: "partner", addedPartnerIds: ["me"] });
    expect(renewed.families).toEqual(families);
  });

  it("allows several partners, with each child belonging to its own pair", () => {
    let edited = add(tree, "second", { addedPartnerIds: ["me"] });
    edited = add(edited, "half", { parentIds: ["me", "second"] });
    expect(partnersOf(edited, "me")).toEqual(["partner", "second"]);
    expect(parentsOf(edited, "half")).toEqual({ fatherId: "me", motherId: "second" });
    expect(parentsOf(edited, "child1")).toEqual({ fatherId: "me", motherId: "partner" });
  });

  it("disappears without a trace when there are no children", () => {
    const edited = add(tree, "second", { addedPartnerIds: ["me"] });
    expect(savePerson(edited, { id: "me", removedPartnerIds: ["second"] }).families).toEqual(families);
  });

  it("ignores adding a partner twice", () => {
    expect(savePerson(tree, { id: "me", addedPartnerIds: ["partner"] }).families).toEqual(families);
  });
});

describe("parents", () => {
  it("joins the family the pair already has", () => {
    const edited = add(tree, "nina", { parentIds: ["mother", "father"] });
    expect(edited.families.find((f) => f.id === "fam-parents")!.childrenIds).toEqual(["me", "sibling1", "nina"]);
    expect(edited.families).toHaveLength(families.length);
  });

  it("creates a family for a new pair and for a single parent", () => {
    const edited = add(add(tree, "a", { parentIds: ["pgf", "mgm"] }), "b", { parentIds: ["mother"] });
    expect(namesOf(Object.values(parentsOf(edited, "a")))).toEqual(["pgf", "mgm"]);
    expect(parentsOf(edited, "b")).toEqual({ fatherId: undefined, motherId: "mother" });
  });

  it("can be removed without touching the siblings", () => {
    const edited = savePerson(tree, { id: "sibling1", parentIds: [] });
    expect(parentsOf(edited, "sibling1")).toEqual({ fatherId: undefined, motherId: undefined });
    expect(parentsOf(edited, "me")).toEqual({ fatherId: "father", motherId: "mother" });
  });

  it.each([
    ["the person", { id: "me", parentIds: ["me"] }, "eigener Elternteil"],
    ["a child", { id: "me", parentIds: ["child1"] }, "Nachkomme"],
    ["a grandchild's line", { id: "pgf", parentIds: ["child1", "mgm"] }, "Nachkomme"],
    ["the same person twice", { id: "pgf", parentIds: ["mgm", "mgm"] }, "zweimal"],
  ])("can't be %s", (_name, edit, message) => {
    expect(() => savePerson(tree, edit)).toThrow(TreeError);
    expect(() => savePerson(tree, edit)).toThrow(message);
  });

  it("can't be their own partner either", () => {
    expect(() => savePerson(tree, { id: "me", addedPartnerIds: ["me"] })).toThrow("eigener Partner");
  });
});

describe("details", () => {
  it("changes only the given fields", () => {
    const edited = savePerson(tree, { id: "me", fields: { birthPlace: undefined, deathPlace: "Kiel" } });
    const before = people.find((p) => p.id === "me")!;
    expect(edited.people.find((p) => p.id === "me")).toEqual({ ...before, birthPlace: undefined, deathPlace: "Kiel" });
    expect(edited.families).toEqual(families);
  });

  it.each(["javascript:alert(1)", "data:text/html,<script>", "www.example.com", " javascript:alert(1)"])(
    "rejects the link %s",
    (url) => {
      const fields = { sources: [{ id: "s", title: "Quelle", url }] };
      expect(() => savePerson(tree, { id: "me", fields })).toThrow("https://");
    }
  );

  it("says so when someone else deleted the person", () => {
    const edited = deletePerson(tree, "me");
    expect(() => savePerson(edited, { id: "me", fields: { firstName: "A", lastName: "B" } })).toThrow("gibt es nicht mehr");
    expect(() => savePerson(edited, { id: "partner", addedPartnerIds: ["me"] })).toThrow("gibt es nicht mehr");
  });
});

describe("deletePerson", () => {
  it("keeps the other parent and drops families that no longer connect anyone", () => {
    const edited = deletePerson(tree, "me");
    expect(parentsOf(edited, "child1")).toEqual({ fatherId: undefined, motherId: "partner" });
    const withoutGrandparents = deletePerson(deletePerson(edited, "pgf"), "pgm");
    expect(withoutGrandparents.families.some((f) => f.id === "fam-paternal")).toBe(false);
  });
});
