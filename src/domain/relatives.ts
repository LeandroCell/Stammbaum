import type { Person, Tree } from "../data/types";

export interface Relatives {
  parents: Person[];
  siblings: { person: Person; isHalf: boolean }[];
  partners: Person[];
  // One group for every other parent.
  children: { otherParent?: Person; people: Person[] }[];
}

export function relativesOf({ people, families }: Tree, id: string): Relatives {
  const byId = new Map(people.map((person) => [person.id, person]));
  const known = (ids: string[]) => ids.flatMap((other) => byId.get(other) ?? []);

  // The first family is the one the tree and the form show.
  const origin = families.find((family) => family.childrenIds.includes(id));
  const parentIds = origin?.partnerIds ?? [];
  const full = new Set(origin?.childrenIds.filter((other) => other !== id));
  const half = new Set(
    families
      .filter((family) => family !== origin && family.partnerIds.some((parentId) => parentIds.includes(parentId)))
      .flatMap((family) => family.childrenIds)
      .filter((other) => other !== id && !full.has(other))
  );

  const own = families.filter((family) => family.partnerIds.includes(id));
  const otherParentOf = (family: (typeof own)[number]) => known(family.partnerIds.filter((other) => other !== id));
  return {
    parents: known(parentIds),
    siblings: [
      ...known([...full]).map((person) => ({ person, isHalf: false })),
      ...known([...half]).map((person) => ({ person, isHalf: true })),
    ],
    partners: own.filter((family) => family.isPartnership !== false).flatMap(otherParentOf),
    children: own
      .map((family) => ({ otherParent: otherParentOf(family)[0], people: known(family.childrenIds) }))
      .filter((group) => group.people.length > 0),
  };
}
