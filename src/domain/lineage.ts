import type { Family } from "../data/types";

// Everyone on the line of descent through a person: their ancestors, and the
// people who lead from them down to the person in the centre of the tree.
export function lineageOf(families: Family[], personId: string, centerPersonId: string): Set<string> {
  // Reversed, because the last entry stays and the first family is the one shown.
  const familyByChild = new Map(
    families.flatMap((family) => family.childrenIds.map((id) => [id, family] as const)).reverse()
  );

  function ancestorsOf(startId: string): Set<string> {
    const found = new Set([startId]);
    for (const id of found) {
      for (const parentId of familyByChild.get(id)?.partnerIds ?? []) found.add(parentId);
    }
    return found;
  }

  const lineage = ancestorsOf(personId);
  for (const id of ancestorsOf(centerPersonId)) {
    if (ancestorsOf(id).has(personId)) lineage.add(id);
  }
  return lineage;
}
