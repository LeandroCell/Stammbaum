import { describe, expect, it } from "vitest";
import type { Family, Person } from "../data/types";
import { classicLayout } from "../layout/classicLayout";
import { radialLayout } from "../layout/radialLayout";
import { parentsOf } from "./editTree";
import { lineageOf } from "./lineage";
import { relativesOf } from "./relatives";

const people: Person[] = ["opa", "oma", "papa", "mama", "ex", "ich", "bruder", "halb", "tante", "fremd"].map((id) => ({
  id,
  firstName: id,
  lastName: "",
}));
const families: Family[] = [
  { id: "f1", partnerIds: ["opa", "oma"], childrenIds: ["papa", "tante"] },
  { id: "f2", partnerIds: ["papa", "mama"], childrenIds: ["ich", "bruder"] },
  { id: "f3", partnerIds: ["papa", "ex"], childrenIds: ["halb"], isPartnership: false },
];
const ids = (list: Person[]) => list.map((p) => p.id);
const of = (id: string) => relativesOf({ people, families }, id);

describe("relativesOf", () => {
  it("finds parents, full and half siblings", () => {
    const { parents, siblings } = of("ich");
    expect(ids(parents)).toEqual(["papa", "mama"]);
    expect(siblings.map(({ person, isHalf }) => [person.id, isHalf])).toEqual([
      ["bruder", false],
      ["halb", true],
    ]);
  });

  it("keeps the children of two partnerships apart", () => {
    const { partners, children } = of("papa");
    expect(ids(partners)).toEqual(["mama"]);
    expect(children.map((group) => [group.otherParent?.id, ids(group.people)])).toEqual([
      ["mama", ["ich", "bruder"]],
      ["ex", ["halb"]],
    ]);
  });

  it("doesn't take the other parent's children for siblings of a half sibling", () => {
    expect(of("halb").siblings.map(({ person }) => person.id)).toEqual(["ich", "bruder"]);
    expect(of("mama").children).toHaveLength(1);
  });

  it("knows full siblings from a couple that stands there twice", () => {
    const twice: Family[] = [
      { id: "a", partnerIds: ["papa", "mama"], childrenIds: ["ich"] },
      { id: "b", partnerIds: ["mama", "papa"], childrenIds: ["bruder"] },
    ];
    expect(relativesOf({ people, families: twice }, "ich").siblings).toMatchObject([{ person: { id: "bruder" }, isHalf: false }]);
    const { partners, children } = relativesOf({ people, families: twice }, "papa");
    expect(ids(partners)).toEqual(["mama"]);
    expect(children.map((group) => ids(group.people))).toEqual([["ich", "bruder"]]);
  });

  it("calls nobody half as long as a parent is unknown", () => {
    const unknown: Family[] = [
      { id: "a", partnerIds: ["papa"], childrenIds: ["ich"] },
      { id: "b", partnerIds: ["papa", "mama"], childrenIds: ["bruder"] },
    ];
    expect(relativesOf({ people, families: unknown }, "ich").siblings[0].isHalf).toBe(false);
  });

  it("shows the same parents everywhere for a child of two families", () => {
    const both: Family[] = [
      { id: "a", partnerIds: ["papa"], childrenIds: ["ich"] },
      { id: "b", partnerIds: ["opa"], childrenIds: ["ich"] },
    ];
    const tree = { people, families: both };
    expect(ids(relativesOf(tree, "ich").parents)).toEqual(["papa"]);
    expect(Object.values(parentsOf(tree, "ich")).filter(Boolean)).toEqual(["papa"]);
    expect([...lineageOf(both, "ich", "ich")]).toEqual(["ich", "papa"]);
    for (const layout of [classicLayout, radialLayout]) {
      const shown = layout(people, both, "ich", { showSiblings: false }).nodes.map((node) => node.personId);
      expect(shown.sort()).toEqual(["ich", "papa"]);
    }
  });

  it("finds nobody for someone unconnected", () => {
    expect(of("fremd")).toEqual({ parents: [], siblings: [], partners: [], children: [] });
  });
});
