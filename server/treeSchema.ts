import { z } from "zod";
import { hasAncestryLoop } from "../src/domain/editTree.js";
import { isWebLink } from "../src/domain/links.js";
import type { Tree } from "../src/data/types.js";
import { HttpError } from "./http.js";

const id = z.string().min(1).max(100);
const short = z.string().max(300);
const long = z.string().max(100_000);
const link = z.string().refine(isWebLink);

// Strict objects: an unknown field means client and server disagree about
// the format, and dropping it silently would lose data.
const person = z.strictObject({
  id,
  firstName: short,
  lastName: short,
  birthName: short.optional(),
  gender: z.enum(["male", "female", "other"]).optional(),
  birthDate: short.optional(),
  birthPlace: short.optional(),
  deathDate: short.optional(),
  deathPlace: short.optional(),
  biography: long.optional(),
  notes: long.optional(),
  photos: z.array(z.strictObject({ id, url: link, caption: short.optional() })).optional(),
  sources: z
    .array(z.strictObject({ id, title: short, url: link.optional(), note: long.optional() }))
    .optional(),
  documents: z.array(z.strictObject({ id, title: short, url: link, type: short.optional() })).optional(),
});

const family = z.strictObject({
  id,
  partnerIds: z.array(id).max(2),
  childrenIds: z.array(id),
  isPartnership: z.literal(false).optional(),
});

const save = z.strictObject({
  baseRevision: z.int().min(0),
  tree: z.strictObject({ people: z.array(person).max(10_000), families: z.array(family).max(10_000) }),
});

export function parseSave(body: unknown): { baseRevision: number; tree: Tree } {
  const result = save.safeParse(body);
  if (!result.success) {
    // The path says where, without repeating what was entered.
    const place = result.error.issues[0].path.join(".") || "Anfrage";
    throw new HttpError(400, "INVALID_REQUEST", `Nicht gespeichert: ungültige Angabe bei „${place}“.`);
  }
  const { people, families } = result.data.tree;
  const peopleIds = new Set(people.map((p) => p.id));
  const isConsistent =
    peopleIds.size === people.length &&
    new Set(families.map((f) => f.id)).size === families.length &&
    families.every(({ partnerIds, childrenIds }) => {
      const members = [...partnerIds, ...childrenIds];
      return new Set(members).size === members.length && members.every((member) => peopleIds.has(member));
    }) &&
    !hasAncestryLoop(families);
  if (!isConsistent) {
    throw new HttpError(422, "CONTRADICTING_TREE", "Nicht gespeichert: Die Beziehungen widersprechen sich.");
  }
  return result.data;
}
