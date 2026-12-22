import { describe, expect, it } from "vitest";
import { yearOf } from "../domain/lifespan";
import { checkTree } from "../domain/treeSchema";
import { demoFiles } from "./demoFiles";
import { families, people } from "./demoFamily";
import { buildFamilyMaps, pickDefaultCenter } from "./familyGraph";

const { peopleById, familyByChildId } = buildFamilyMaps(people, families);

function generationsAbove(personId: string): number {
  const parents = familyByChildId.get(personId)?.partnerIds ?? [];
  return parents.length === 0 ? 1 : 1 + Math.max(...parents.map(generationsAbove));
}

describe("the invented family of the demo", () => {
  it("is a tree the app would accept and save", () => {
    expect(() => checkTree({ people, families })).not.toThrow();
  });

  it("opens on someone with at least four generations", () => {
    expect(generationsAbove(pickDefaultCenter(people, families)!)).toBeGreaterThanOrEqual(4);
  });

  it("has believable ages", () => {
    for (const { firstName, birthDate, deathDate } of people) {
      const [birth, death] = [yearOf(birthDate), yearOf(deathDate)];
      if (birth && death) {
        expect(death - birth, firstName).toBeGreaterThan(0);
        expect(death - birth, firstName).toBeLessThan(105);
      }
    }
    for (const { partnerIds, childrenIds } of families) {
      for (const parent of partnerIds.map((id) => peopleById.get(id)!)) {
        for (const child of childrenIds.map((id) => peopleById.get(id)!)) {
          const [born, had, died] = [parent.birthDate, child.birthDate, parent.deathDate].map(yearOf);
          const pair = `${parent.firstName}, ${child.firstName}`;
          if (born && had) expect(had - born, pair).toBeGreaterThanOrEqual(18);
          if (born && had) expect(had - born, pair).toBeLessThanOrEqual(parent.gender === "female" ? 45 : 60);
          if (died && had) expect(died, pair).toBeGreaterThanOrEqual(had);
        }
      }
    }
  });

  it("comes with every picture it mentions and links nowhere else", () => {
    const urls = people.flatMap((p) => [...(p.photos ?? []), ...(p.documents ?? [])].map(({ url }) => url));
    expect(urls.length).toBeGreaterThan(0);
    expect(Object.keys(demoFiles).sort()).toEqual([...new Set(urls)].sort());
    expect(people.flatMap((p) => p.sources ?? []).filter(({ url }) => url)).toEqual([]);
  });
});
