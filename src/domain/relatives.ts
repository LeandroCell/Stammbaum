import type { Family, Person, Tree } from "../data/types";
import { partnersOf } from "./editTree";

export interface Relatives {
  parents: Person[];
  siblings: { person: Person; isHalf: boolean }[];
  partners: Person[];
  // One group for every other parent.
  children: { otherParent?: Person; people: Person[] }[];
}

export function relativesOf(tree: Tree, id: string): Relatives {
  const { people, families } = tree;
  const byId = new Map(people.map((person) => [person.id, person]));
  const known = (ids: Iterable<string>) => [...new Set(ids)].flatMap((other) => byId.get(other) ?? []);

  // The first family is the one the tree and the form show.
  const origin = families.find((family) => family.childrenIds.includes(id));
  const parentIds = origin?.partnerIds ?? [];
  const full = new Set(origin?.childrenIds);
  const half = new Set<string>();
  for (const family of families) {
    if (family === origin || !family.partnerIds.some((parentId) => parentIds.includes(parentId))) continue;
    // With a parent unknown, nobody can say that the siblings share only one.
    const isHalf = family.partnerIds.length > 1 && parentIds.length > 1 && !hasSameParents(family, parentIds);
    for (const childId of family.childrenIds) (isHalf ? half : full).add(childId);
  }
  const siblings = [...known(full), ...known(half)].filter((person) => person.id !== id);

  const childrenByParent = new Map<string | undefined, string[]>();
  for (const { partnerIds, childrenIds } of families) {
    if (!partnerIds.includes(id) || childrenIds.length === 0) continue;
    const otherId = partnerIds.find((other) => other !== id);
    childrenByParent.set(otherId, [...(childrenByParent.get(otherId) ?? []), ...childrenIds]);
  }
  return {
    parents: known(parentIds),
    siblings: [...new Set(siblings)].map((person) => ({ person, isHalf: !full.has(person.id) })),
    partners: known(partnersOf(tree, id)),
    children: [...childrenByParent].map(([otherId, childrenIds]) => ({
      otherParent: otherId === undefined ? undefined : byId.get(otherId),
      people: known(childrenIds),
    })),
  };
}

function hasSameParents(family: Family, parentIds: string[]): boolean {
  return parentIds.every((parentId) => family.partnerIds.includes(parentId));
}
