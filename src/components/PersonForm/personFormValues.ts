import type { DocumentRef, Gender, Person, Photo, Source, Tree } from "../../data/types";
import { childrenOf, parentsOf, partnersOf, type ListChange, type PersonEdit } from "../../domain/editTree";

export interface PersonFormValues {
  firstName: string;
  lastName: string;
  birthName: string;
  gender: Gender | "";
  birthDate: string;
  birthPlace: string;
  deathDate: string;
  deathPlace: string;
  biography: string;
  fatherId: string;
  motherId: string;
  partnerIds: string[];
  childIds: string[];
  photos: Photo[];
  sources: Source[];
  documents: DocumentRef[];
}

export function emptyPersonFormValues(): PersonFormValues {
  return {
    firstName: "",
    lastName: "",
    birthName: "",
    gender: "",
    birthDate: "",
    birthPlace: "",
    deathDate: "",
    deathPlace: "",
    biography: "",
    fatherId: "",
    motherId: "",
    partnerIds: [],
    childIds: [],
    photos: [],
    sources: [],
    documents: [],
  };
}

export function personToFormValues(person: Person, tree: Tree): PersonFormValues {
  const { fatherId = "", motherId = "" } = parentsOf(tree, person.id);
  return {
    firstName: person.firstName,
    lastName: person.lastName,
    birthName: person.birthName ?? "",
    gender: person.gender ?? "",
    birthDate: person.birthDate ?? "",
    birthPlace: person.birthPlace ?? "",
    deathDate: person.deathDate ?? "",
    deathPlace: person.deathPlace ?? "",
    biography: person.biography ?? "",
    fatherId,
    motherId,
    partnerIds: partnersOf(tree, person.id),
    childIds: childrenOf(tree, person.id),
    photos: person.photos ?? [],
    sources: person.sources ?? [],
    documents: person.documents ?? [],
  };
}

// Contains only the differences, see PersonEdit.
export function toPersonEdit(id: string, before: PersonFormValues, after: PersonFormValues): PersonEdit {
  const fieldsBefore = toFields(before);
  const changed = Object.entries(toFields(after)).filter(
    ([key, value]) => JSON.stringify(value) !== JSON.stringify(fieldsBefore[key as keyof typeof fieldsBefore])
  );
  const parents: PersonEdit["parents"] = {};
  if (before.fatherId !== after.fatherId) parents.fatherId = after.fatherId;
  if (before.motherId !== after.motherId) parents.motherId = after.motherId;
  const listsBefore = toLists(before);
  const listsAfter = toLists(after);
  return {
    id,
    fields: Object.fromEntries(changed),
    lists: {
      photos: listChange(listsBefore.photos, listsAfter.photos),
      sources: listChange(listsBefore.sources, listsAfter.sources),
      documents: listChange(listsBefore.documents, listsAfter.documents),
    },
    parents: Object.keys(parents).length > 0 ? parents : undefined,
    addedPartnerIds: without(after.partnerIds, before.partnerIds),
    removedPartnerIds: without(before.partnerIds, after.partnerIds),
    addedChildIds: without(after.childIds, before.childIds),
    removedChildIds: without(before.childIds, after.childIds),
  };
}

function without(ids: string[], others: string[]): string[] {
  return ids.filter((id) => !others.includes(id));
}

function toFields(values: PersonFormValues): NonNullable<PersonEdit["fields"]> {
  return {
    firstName: values.firstName.trim(),
    lastName: values.lastName.trim(),
    birthName: optional(values.birthName),
    gender: values.gender || undefined,
    birthDate: optional(values.birthDate),
    birthPlace: optional(values.birthPlace),
    deathDate: optional(values.deathDate),
    deathPlace: optional(values.deathPlace),
    biography: optional(values.biography),
  };
}

// Drops rows left empty.
function toLists(values: PersonFormValues) {
  return {
    photos: values.photos
      .filter((photo) => photo.url.trim())
      .map(({ id, url, caption }) => ({ id, url: url.trim(), caption: optional(caption) })),
    sources: values.sources
      .filter((source) => source.title.trim())
      .map(({ id, title, url, note }) => ({ id, title: title.trim(), url: optional(url), note: optional(note) })),
    documents: values.documents
      .filter((document) => document.title.trim() && document.url.trim())
      .map(({ id, title, url, type }) => ({ id, title: title.trim(), url: url.trim(), type: optional(type) })),
  };
}

function optional(value = ""): string | undefined {
  return value.trim() || undefined;
}

function listChange<T extends { id: string }>(before: T[], after: T[]): ListChange<T> | undefined {
  const isUnchanged = (entry: T) => before.some((old) => JSON.stringify(old) === JSON.stringify(entry));
  const saved = after.filter((entry) => !isUnchanged(entry));
  const changedIds = saved.filter(({ id }) => before.some((old) => old.id === id)).map(({ id }) => id);
  const removedIds = before.filter(({ id }) => !after.some((entry) => entry.id === id)).map(({ id }) => id);
  return saved.length + removedIds.length > 0 ? { saved, changedIds, removedIds } : undefined;
}
