import type { Family, Person, Tree } from "../data/types.js";
import { isWebLink, linksOf } from "./links.js";

// An edit the tree can't take. The message is meant for the user.
export class TreeError extends Error {}

// Only what the user really changed, so that repeating the edit on a newer
// tree leaves everything else the other person did alone.
export interface PersonEdit {
  id: string;
  isNew?: boolean;
  fields?: Partial<Omit<Person, "id">>;
  parentIds?: string[];
  addedPartnerIds?: string[];
  removedPartnerIds?: string[];
}

export function savePerson(tree: Tree, edit: PersonEdit): Tree {
  const { id, isNew, fields, parentIds, addedPartnerIds = [], removedPartnerIds = [] } = edit;
  const before = isNew ? { id, firstName: "", lastName: "" } : tree.people.find((p) => p.id === id);
  if (!before) throw new TreeError("Die bearbeitete Person gibt es nicht mehr.");
  const person: Person = { ...before, ...fields };
  if (!linksOf(person).every(isWebLink)) {
    throw new TreeError("Links müssen mit https:// oder http:// beginnen.");
  }

  const people = isNew ? [...tree.people, person] : tree.people.map((p) => (p.id === id ? person : p));
  for (const otherId of [...(parentIds ?? []), ...addedPartnerIds]) {
    if (!people.some((p) => p.id === otherId)) throw new TreeError("Eine der gewählten Personen gibt es nicht mehr.");
  }

  let families = tree.families;
  if (parentIds) families = setParents(families, id, parentIds);
  for (const partnerId of removedPartnerIds) families = setPartnership(families, id, partnerId, false);
  for (const partnerId of addedPartnerIds) families = setPartnership(families, id, partnerId, true);
  return { people, families: families.filter(connectsSomeone) };
}

export function deletePerson(tree: Tree, id: string): Tree {
  const families = tree.families.map((family) => ({
    ...family,
    partnerIds: family.partnerIds.filter((partnerId) => partnerId !== id),
    childrenIds: family.childrenIds.filter((childId) => childId !== id),
  }));
  return { people: tree.people.filter((p) => p.id !== id), families: families.filter(connectsSomeone) };
}

export function partnersOf(tree: Tree, id: string): string[] {
  return tree.families
    .filter((family) => family.partnerIds.includes(id) && family.isPartnership !== false)
    .flatMap((family) => family.partnerIds.filter((partnerId) => partnerId !== id));
}

export function parentsOf(tree: Tree, id: string): { fatherId?: string; motherId?: string } {
  const parentIds = tree.families.find((family) => family.childrenIds.includes(id))?.partnerIds ?? [];
  const genderOf = (parentId: string) => tree.people.find((p) => p.id === parentId)?.gender;
  const fatherId =
    parentIds.find((parentId) => genderOf(parentId) === "male") ??
    parentIds.find((parentId) => genderOf(parentId) !== "female") ??
    (parentIds.length > 1 ? parentIds[0] : undefined);
  return { fatherId, motherId: parentIds.find((parentId) => parentId !== fatherId) };
}

// Follows every parent link once; true if someone turns up above themselves.
export function hasAncestryLoop(families: Family[]): boolean {
  const parentsByChild = new Map<string, string[]>();
  for (const family of families) {
    for (const childId of family.childrenIds) {
      parentsByChild.set(childId, [...(parentsByChild.get(childId) ?? []), ...family.partnerIds]);
    }
  }
  // Repeatedly strike out everyone whose parents are all struck out. Only
  // people in or below a loop remain.
  const waiting = new Map([...parentsByChild].map(([id, parents]) => [id, parents.length]));
  const childrenByParent = new Map<string, string[]>();
  for (const [childId, parents] of parentsByChild) {
    for (const parentId of parents) childrenByParent.set(parentId, [...(childrenByParent.get(parentId) ?? []), childId]);
  }
  const done = [...childrenByParent.keys(), ...waiting.keys()].filter((id) => !waiting.get(id));
  const queue = [...new Set(done)];
  for (let id = queue.pop(); id !== undefined; id = queue.pop()) {
    waiting.delete(id);
    for (const childId of childrenByParent.get(id) ?? []) {
      const left = waiting.get(childId)! - 1;
      waiting.set(childId, left);
      if (left === 0) queue.push(childId);
    }
  }
  return waiting.size > 0;
}

function setParents(families: Family[], childId: string, parentIds: string[]): Family[] {
  if (parentIds.includes(childId)) throw new TreeError("Niemand kann sein eigener Elternteil sein.");
  if (new Set(parentIds).size < parentIds.length) throw new TreeError("Dieselbe Person ist zweimal als Elternteil gewählt.");

  const others = families.map((family) => ({
    ...family,
    childrenIds: family.childrenIds.filter((id) => id !== childId),
  }));
  if (parentIds.length === 0) return others;

  const existing = others.find((family) => isSameGroup(family.partnerIds, parentIds));
  const edited = existing
    ? others.map((family) =>
        family === existing ? { ...family, childrenIds: [...family.childrenIds, childId] } : family
      )
    : [...others, { id: newId("fam"), partnerIds: parentIds, childrenIds: [childId] }];
  if (hasAncestryLoop(edited)) throw new TreeError("Ein Nachkomme kann nicht zugleich Elternteil sein.");
  return edited;
}

// A pair with children stays in the tree after separating, only marked:
// removing it would take the children's parents away.
function setPartnership(families: Family[], personId: string, partnerId: string, arePartners: boolean): Family[] {
  if (personId === partnerId) throw new TreeError("Niemand kann sein eigener Partner sein.");
  const isPair = (family: Family) => isSameGroup(family.partnerIds, [personId, partnerId]);
  if (arePartners && !families.some(isPair)) {
    return [...families, { id: newId("fam"), partnerIds: [personId, partnerId], childrenIds: [] }];
  }
  return families.map((family) => {
    if (!isPair(family)) return family;
    const { isPartnership: _, ...rest } = family;
    return arePartners ? rest : { ...rest, isPartnership: false };
  });
}

function connectsSomeone({ partnerIds, childrenIds, isPartnership }: Family): boolean {
  const hasPartners = partnerIds.length > 1 && isPartnership !== false;
  return hasPartners || (childrenIds.length > 0 && partnerIds.length + childrenIds.length > 1);
}

function isSameGroup(a: string[], b: string[]): boolean {
  return a.length === b.length && b.every((id) => a.includes(id));
}

export function newId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID()}`;
}
