import { describe, expect, it } from "vitest";
import type { Family } from "../data/types";
import { lineageOf } from "./lineage";

const families: Family[] = [
  { id: "f1", partnerIds: ["grandfather", "grandmother"], childrenIds: ["father", "aunt"] },
  { id: "f2", partnerIds: ["father", "mother"], childrenIds: ["me", "sister"] },
  { id: "f3", partnerIds: ["greatgrandfather"], childrenIds: ["grandfather"] },
];
const lineage = (personId: string) => [...lineageOf(families, personId, "me")].sort();

describe("lineageOf", () => {
  it("shows all ancestors of the person in the centre, but no siblings", () => {
    expect(lineage("me")).toEqual(["father", "grandfather", "grandmother", "greatgrandfather", "me", "mother"]);
  });

  it("leads from an ancestor down to the centre", () => {
    expect(lineage("grandfather")).toEqual(["father", "grandfather", "greatgrandfather", "me"]);
  });

  it("shows only the ancestors of someone beside the line", () => {
    expect(lineage("aunt")).toEqual(["aunt", "grandfather", "grandmother", "greatgrandfather"]);
  });

  it("ends for a circle of ancestors", () => {
    const circle: Family[] = [
      { id: "a", partnerIds: ["x"], childrenIds: ["y"] },
      { id: "b", partnerIds: ["y"], childrenIds: ["x"] },
    ];
    expect([...lineageOf(circle, "x", "x")].sort()).toEqual(["x", "y"]);
  });
});
