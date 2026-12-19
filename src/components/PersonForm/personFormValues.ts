import type { DocumentRef, Gender, Person, Photo, Source, Tree } from "../../data/types";
import { parentsOf, partnersOf, type PersonEdit } from "../../domain/editTree";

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
  const haveParentsChanged = before.fatherId !== after.fatherId || before.motherId !== after.motherId;
  return {
    id,
    fields: Object.fromEntries(changed),
    parentIds: haveParentsChanged ? [after.fatherId, after.motherId].filter(Boolean) : undefined,
    addedPartnerIds: after.partnerIds.filter((partnerId) => !before.partnerIds.includes(partnerId)),
    removedPartnerIds: before.partnerIds.filter((partnerId) => !after.partnerIds.includes(partnerId)),
  };
}

function toFields(values: PersonFormValues): Omit<Person, "id"> {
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
    photos: optionalList(
      values.photos
        .filter((photo) => photo.url.trim())
        .map(({ id, url, caption }) => ({ id, url: url.trim(), caption: optional(caption) }))
    ),
    sources: optionalList(
      values.sources
        .filter((source) => source.title.trim())
        .map(({ id, title, url, note }) => ({ id, title: title.trim(), url: optional(url), note: optional(note) }))
    ),
    documents: optionalList(
      values.documents
        .filter((document) => document.title.trim() && document.url.trim())
        .map(({ id, title, url, type }) => ({ id, title: title.trim(), url: url.trim(), type: optional(type) }))
    ),
  };
}

function optional(value = ""): string | undefined {
  return value.trim() || undefined;
}

function optionalList<T>(list: T[]): T[] | undefined {
  return list.length > 0 ? list : undefined;
}
