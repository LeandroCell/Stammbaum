import { describe, expect, it } from "vitest";
import { families, people } from "../data/sampleData";
import type { Tree } from "../data/types";
import { childrenOf, deletePerson, parentsOf, partnersOf, savePerson, TreeError } from "./editTree";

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
    edited = add(edited, "half", { parents: { fatherId: "me", motherId: "second" } });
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
    const edited = add(tree, "nina", { parents: { fatherId: "mother", motherId: "father" } });
    expect(edited.families.find((f) => f.id === "fam-parents")!.childrenIds).toEqual(["me", "sibling1", "nina"]);
    expect(edited.families).toHaveLength(families.length);
  });

  it("creates a family for a new pair and for a single parent", () => {
    const edited = add(add(tree, "a", { parents: { fatherId: "pgf", motherId: "mgm" } }), "b", { parents: { motherId: "mother" } });
    expect(namesOf(Object.values(parentsOf(edited, "a")))).toEqual(["pgf", "mgm"]);
    expect(parentsOf(edited, "b")).toEqual({ fatherId: undefined, motherId: "mother" });
  });

  it("can be removed without touching the siblings", () => {
    const edited = savePerson(tree, { id: "sibling1", parents: { fatherId: "", motherId: "" } });
    expect(parentsOf(edited, "sibling1")).toEqual({ fatherId: undefined, motherId: undefined });
    expect(parentsOf(edited, "me")).toEqual({ fatherId: "father", motherId: "mother" });
  });

  it("keeps a second pair of parents the form never showed", () => {
    const adoptive = { id: "adoptive", partnerIds: ["pgf", "mgm"], childrenIds: ["me"] };
    const edited = savePerson({ people, families: [...families, adoptive] }, { id: "me", parents: { motherId: "" } });
    expect(parentsOf(edited, "me")).toEqual({ fatherId: "father", motherId: undefined });
    expect(edited.families).toContainEqual(adoptive);
  });

  it("shows two mothers as both parents", () => {
    const edited = add(tree, "a", { parents: { fatherId: "pgm", motherId: "mgm" } });
    expect(parentsOf(edited, "a")).toEqual({ fatherId: "pgm", motherId: "mgm" });
  });

  it.each([
    ["the person", { id: "me", parents: { fatherId: "me", motherId: "" } }, "eigener Elternteil"],
    ["a child", { id: "me", parents: { fatherId: "child1", motherId: "" } }, "Nachkomme"],
    ["a grandchild's line", { id: "pgf", parents: { fatherId: "child1", motherId: "mgm" } }, "Nachkomme"],
    ["the same person twice", { id: "pgf", parents: { fatherId: "mgm", motherId: "mgm" } }, "zweimal"],
  ])("can't be %s", (_name, edit, message) => {
    expect(() => savePerson(tree, edit)).toThrow(TreeError);
    expect(() => savePerson(tree, edit)).toThrow(message);
  });

  it("can't be their own partner either", () => {
    expect(() => savePerson(tree, { id: "me", addedPartnerIds: ["me"] })).toThrow("eigener Partner");
  });
});

describe("children", () => {
  const alone = add(tree, "ich");

  it("get their parents while those are entered, one after the other", () => {
    let edited = add(alone, "papa", { fields: { firstName: "Papa", gender: "male" }, addedChildIds: ["ich"] });
    expect(parentsOf(edited, "ich")).toEqual({ fatherId: "papa", motherId: undefined });
    edited = add(edited, "mama", { fields: { firstName: "Mama", gender: "female" }, addedChildIds: ["ich"] });
    expect(parentsOf(edited, "ich")).toEqual({ fatherId: "papa", motherId: "mama" });
    expect(partnersOf(edited, "mama")).toEqual(["papa"]);
    expect(edited.families).toHaveLength(families.length + 1);
  });

  it("can be several, also together with a new partner", () => {
    const edited = add(add(alone, "schwester"), "mama", { addedChildIds: ["ich", "schwester"], addedPartnerIds: ["pgf"] });
    expect(childrenOf(edited, "mama")).toEqual(["ich", "schwester"]);
    // Nobody said that the partner is their parent.
    expect(childrenOf(edited, "pgf")).toEqual(childrenOf(tree, "pgf"));
  });

  it("keep the other parent and their siblings when one parent is removed", () => {
    const edited = savePerson(tree, { id: "mother", removedChildIds: ["me"] });
    expect(parentsOf(edited, "me")).toEqual({ fatherId: "father", motherId: undefined });
    expect(parentsOf(edited, "sibling1")).toEqual({ fatherId: "father", motherId: "mother" });
  });

  it("never lose a parent to a third one", () => {
    expect(() => add(tree, "third", { addedChildIds: ["me"] })).toThrow("Max Berger hat schon zwei Eltern");
  });

  it("stay as they are when added or removed twice", () => {
    expect(savePerson(tree, { id: "mother", addedChildIds: ["me"] }).families).toEqual(families);
    expect(savePerson(tree, { id: "pgf", removedChildIds: ["me"] }).families).toEqual(families);
  });

  it("can't be an ancestor, the person themselves or someone deleted", () => {
    expect(() => savePerson(alone, { id: "ich", addedChildIds: ["ich"] })).toThrow("eigener Elternteil");
    expect(() => savePerson(tree, { id: "child1", addedChildIds: ["pgf"] })).toThrow("Ein Nachkomme");
    expect(() => add(tree, "neu", { addedChildIds: ["weg"] })).toThrow("gibt es nicht mehr");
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
      const lists = { sources: { saved: [{ id: "s", title: "Quelle", url }], changedIds: [], removedIds: [] } };
      expect(() => savePerson(tree, { id: "me", lists })).toThrow("https://");
    }
  );

  describe("changing an entry someone else removed", () => {
    const change = (url: string) => {
      const saved = [{ id: "p", url, caption: "Am Hof" }];
      return savePerson(tree, { id: "me", lists: { photos: { saved, changedIds: ["p"], removedIds: [] } } });
    };

    it("says so for a file, which may be deleted by now", () => {
      expect(() => change("/api/files/1")).toThrow("wurde inzwischen entfernt");
      expect(() => change("https://stammbaum.example/api/files/1")).toThrow("wurde inzwischen entfernt");
    });

    it("keeps what was entered for a link elsewhere", () => {
      const edited = change("https://example.com/hof.jpg");
      expect(edited.people.find((p) => p.id === "me")?.photos).toHaveLength(1);
    });
  });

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
