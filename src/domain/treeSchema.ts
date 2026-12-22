import { z } from "zod";
import type { Tree } from "../data/types.js";
import { hasAncestryLoop, TreeError } from "./editTree.js";
import { isFileOrWebLink, isWebLink } from "./links.js";

// The server saves only what passes here, and the browser checks the same
// before showing an edit, so nobody goes on working on an unsavable tree.

// Without this, zod tries out eval(), which the page's security policy blocks.
z.config({ jitless: true });

const id = z.string().min(1).max(100);
const short = z.string().max(300);
const long = z.string().max(100_000);
const link = z.string().refine(isWebLink);
const file = z.string().refine(isFileOrWebLink);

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
  photos: z.array(z.strictObject({ id, url: file, caption: short.optional() })).optional(),
  sources: z
    .array(z.strictObject({ id, title: short, url: link.optional(), note: long.optional() }))
    .optional(),
  documents: z.array(z.strictObject({ id, title: short, url: file, type: short.optional() })).optional(),
});

const family = z.strictObject({
  id,
  partnerIds: z.array(id).max(2),
  childrenIds: z.array(id),
  isPartnership: z.literal(false).optional(),
});

export const treeSchema = z.strictObject({
  people: z.array(person).max(10_000),
  families: z.array(family).max(10_000),
});

const FIELD_LABELS: Record<string, string> = {
  firstName: "Vorname",
  lastName: "Nachname",
  birthName: "Geburtsname",
  birthDate: "Geburtsdatum",
  birthPlace: "Geburtsort",
  deathDate: "Sterbedatum",
  deathPlace: "Sterbeort",
  biography: "Biografie",
  photos: "Bilder",
  sources: "Quellen",
  documents: "Dokumente",
};

export function checkRelations({ people, families }: Tree): void {
  if (hasAncestryLoop(families)) {
    throw new TreeError("Die Beziehungen widersprechen sich: Jemand ist sein eigener Vorfahre.");
  }
  const peopleIds = new Set(people.map((p) => p.id));
  const isConsistent =
    peopleIds.size === people.length &&
    new Set(families.map((f) => f.id)).size === families.length &&
    families.every(({ partnerIds, childrenIds }) => {
      const members = [...partnerIds, ...childrenIds];
      return new Set(members).size === members.length && members.every((member) => peopleIds.has(member));
    });
  if (!isConsistent) throw new TreeError("Die Beziehungen widersprechen sich.");
}

export function checkTree(tree: Tree): void {
  const result = treeSchema.safeParse(tree);
  if (!result.success) {
    const { path, code } = result.error.issues[0];
    const affected = path[0] === "people" ? tree.people[path[1] as number] : undefined;
    const name = affected ? ` bei ${affected.firstName} ${affected.lastName}`.slice(0, 80) : "";
    const label = FIELD_LABELS[String(path[2])] ?? "Stammbaum";
    throw new TreeError(`${code === "too_big" ? "Zu lang" : "Ungültig"}: „${label}“${name}.`);
  }
  checkRelations(tree);
}
