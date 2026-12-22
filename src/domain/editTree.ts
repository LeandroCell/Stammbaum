import type { Family, Person, Tree } from "../data/types.js";
import { nameOf } from "./names.js";
import { isFileOrWebLink, isWebLink } from "./links.js";

// An edit the tree can't take. The message is meant for the user.
export class TreeError extends Error {}

type ListName = "photos" | "sources" | "documents";
type Entry<K extends ListName> = NonNullable<Person[K]>[number];

export interface ListChange<T> {
  // Added or changed, recognized by their id.
  saved: T[];
  // Those of `saved` that were there before.
  changedIds: string[];
  removedIds: string[];
}

// Only what the user really changed, so that repeating the edit on a newer
// tree leaves everything else the other person did alone.
export interface PersonEdit {
  id: string;
  isNew?: boolean;
  fields?: Partial<Omit<Person, "id" | ListName>>;
  lists?: { [K in ListName]?: ListChange<Entry<K>> };
  // An empty id removes that parent, a missing one leaves it as it is.
  parents?: { fatherId?: string; motherId?: string };
  addedPartnerIds?: string[];
  removedPartnerIds?: string[];
  addedChildIds?: string[];
  removedChildIds?: string[];
}

export function savePerson(tree: Tree, edit: PersonEdit): Tree {
  const { id, isNew, fields, lists = {}, parents, addedPartnerIds = [], removedPartnerIds = [] } = edit;
  const { addedChildIds = [], removedChildIds = [] } = edit;
  // A new person can be there already: when their saving went unanswered.
  const existing = tree.people.find((p) => p.id === id);
  const before: Person | undefined = existing ?? (isNew ? { id, firstName: "", lastName: "" } : undefined);
  if (!before) throw new TreeError("Die bearbeitete Person gibt es nicht mehr.");
  const person: Person = { ...before, ...fields };
  if (lists.photos) person.photos = changeList(before.photos, lists.photos);
  if (lists.sources) person.sources = changeList(before.sources, lists.sources);
  if (lists.documents) person.documents = changeList(before.documents, lists.documents);
  const { photos = [], documents = [], sources = [] } = person;
  const areLinksSafe =
    [...photos, ...documents].every(({ url }) => isFileOrWebLink(url)) &&
    sources.every(({ url }) => !url || isWebLink(url));
  if (!areLinksSafe) {
    throw new TreeError("Links müssen mit https:// oder http:// beginnen.");
  }

  const people = existing ? tree.people.map((p) => (p.id === id ? person : p)) : [...tree.people, person];
  const { fatherId, motherId } = { ...parentsOf(tree, id), ...parents };
  const parentIds = [fatherId, motherId].filter((parentId) => !!parentId) as string[];
  for (const otherId of [...(parents ? parentIds : []), ...addedPartnerIds, ...addedChildIds]) {
    if (!people.some((p) => p.id === otherId)) throw new TreeError("Eine der gewählten Personen gibt es nicht mehr.");
  }

  let families = tree.families;
  if (parents) families = setParents(families, id, parentIds);
  for (const childId of removedChildIds) families = setChild(families, id, childId, false, people);
  for (const childId of addedChildIds) families = setChild(families, id, childId, true, people);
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
  const partnerIds = tree.families
    .filter((family) => family.partnerIds.includes(id) && family.isPartnership !== false)
    .flatMap((family) => family.partnerIds.filter((partnerId) => partnerId !== id));
  return [...new Set(partnerIds)];
}

// Only those who have this person as a parent in the family shown for them,
// see parentsOf.
export function childrenOf({ families }: Tree, id: string): string[] {
  const own = families.filter((family) => family.partnerIds.includes(id));
  const childIds = new Set(own.flatMap((family) => family.childrenIds));
  return [...childIds].filter((childId) => shownParentIds(families, childId).includes(id));
}

function shownParentIds(families: Family[], childId: string): string[] {
  return families.find((family) => family.childrenIds.includes(childId))?.partnerIds ?? [];
}

export function parentsOf(tree: Tree, id: string): { fatherId?: string; motherId?: string } {
  const parentIds = shownParentIds(tree.families, id);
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

function changeList<T extends { id: string; url?: string }>(
  list: T[] = [],
  { saved, changedIds, removedIds }: ListChange<T>
): T[] | undefined {
  const kept = list
    .filter((entry) => !removedIds.includes(entry.id))
    .map((entry) => saved.find(({ id }) => id === entry.id) ?? entry);
  const added = saved.filter(({ id }) => !list.some((entry) => entry.id === id));
  // Its file may be deleted by now, and adding it again would show a broken one.
  if (added.some(({ id, url }) => changedIds.includes(id) && url?.includes("/api/files/"))) {
    throw new TreeError("Ein Bild oder Dokument, das du geändert hast, wurde inzwischen entfernt.");
  }
  return kept.length + added.length > 0 ? [...kept, ...added] : undefined;
}

function setParents(families: Family[], childId: string, parentIds: string[]): Family[] {
  if (parentIds.includes(childId)) throw new TreeError("Niemand kann sein eigener Elternteil sein.");
  if (new Set(parentIds).size < parentIds.length) throw new TreeError("Dieselbe Person ist zweimal als Elternteil gewählt.");

  // Someone can be a child in a second family, such as an adoptive one. Only
  // the first is shown and edited, see parentsOf.
  const shown = families.find((family) => family.childrenIds.includes(childId));
  const others = families.map((family) =>
    family === shown ? { ...family, childrenIds: family.childrenIds.filter((id) => id !== childId) } : family
  );
  if (parentIds.length === 0) return others;

  const existing = others.find((family) => isSameGroup(family.partnerIds, parentIds));
  const target = existing
    ? { ...existing, childrenIds: [...new Set([...existing.childrenIds, childId])] }
    : { id: newId("fam"), partnerIds: parentIds, childrenIds: [childId] };
  const edited = existing ? others.map((family) => (family === existing ? target : family)) : [...others, target];
  // Stay ahead of a second family, or that one would be shown from now on.
  const second = edited.findIndex((family) => family !== target && family.childrenIds.includes(childId));
  if (second !== -1 && second < edited.indexOf(target)) {
    edited.splice(edited.indexOf(target), 1);
    edited.splice(second, 0, target);
  }
  if (hasAncestryLoop(edited)) throw new TreeError("Ein Nachkomme kann nicht zugleich Elternteil sein.");
  return edited;
}

function setChild(families: Family[], id: string, childId: string, isChild: boolean, people: Person[]): Family[] {
  const parentIds = shownParentIds(families, childId);
  if (parentIds.includes(id) === isChild) return families;
  if (!isChild) return setParents(families, childId, parentIds.filter((parentId) => parentId !== id));
  if (parentIds.length > 1) {
    const child = people.find((person) => person.id === childId)!;
    throw new TreeError(`${nameOf(child)} hat schon zwei Eltern. Entferne dort zuerst Vater oder Mutter.`);
  }
  return setParents(families, childId, [...parentIds, id]);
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
