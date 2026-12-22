import { describe, expect, it } from "vitest";
import { classicLayout } from "./classicLayout";
import { buildAncestors, countOverlaps } from "./largeTree.fixture";
import { radialLayout } from "./radialLayout";

describe.each([
  ["classicLayout", classicLayout],
  ["radialLayout", radialLayout],
])("%s with many generations", (_name, layout) => {
  it("shows every known generation", () => {
    const { people, families } = buildAncestors(9);
    const { nodes } = layout(people, families, "1");
    expect(nodes).toHaveLength(people.length);
    expect(Math.min(...nodes.map((node) => node.generation))).toBe(-8);
    expect(countOverlaps(nodes)).toBe(0);
  });

  // Parents who are siblings, in each of 40 generations: 2 to the power of 40
  // ways lead up to the first couple.
  it("shows shared ancestors once and quickly", () => {
    const people = Array.from({ length: 40 }, (_, i) => [
      { id: `m${i}`, firstName: "M", lastName: "X", gender: "male" as const },
      { id: `w${i}`, firstName: "W", lastName: "X", gender: "female" as const },
    ]).flat();
    const families = Array.from({ length: 39 }, (_, i) => ({
      id: `f${i}`,
      partnerIds: [`m${i + 1}`, `w${i + 1}`],
      childrenIds: [`m${i}`, `w${i}`],
    }));
    const { nodes } = layout(people, families, "m0");
    const ids = nodes.map((node) => node.personId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual(expect.arrayContaining(["m39", "w39"]));
    expect(countOverlaps(nodes)).toBe(0);
  });

  it("ends for a circle of ancestors", () => {
    const people = ["a", "b"].map((id) => ({ id, firstName: id, lastName: "X" }));
    const families = [
      { id: "f1", partnerIds: ["a"], childrenIds: ["b"] },
      { id: "f2", partnerIds: ["b"], childrenIds: ["a"] },
    ];
    expect(layout(people, families, "a").nodes).toHaveLength(2);
  });
});
