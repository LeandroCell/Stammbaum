import { describe, expect, it } from "vitest";
import type { Family, Person } from "../data/types";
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

  it("finds nobody for someone unconnected", () => {
    expect(of("fremd")).toEqual({ parents: [], siblings: [], partners: [], children: [] });
  });
});
