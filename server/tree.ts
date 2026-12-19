import { z } from "zod";
import type { StoredTree, Tree } from "../src/data/types.js";
import { TreeError } from "../src/domain/editTree.js";
import { checkRelations, treeSchema } from "../src/domain/treeSchema.js";
import type { Db } from "./db.js";
import { HttpError } from "./http.js";

const save = z.strictObject({ baseRevision: z.int().min(0), tree: treeSchema });

export function parseSave(body: unknown): { baseRevision: number; tree: Tree } {
  const result = save.safeParse(body);
  if (!result.success) {
    // The path says where, without repeating what was entered.
    const place = result.error.issues[0].path.join(".") || "Anfrage";
    throw new HttpError(400, "INVALID_REQUEST", `Nicht gespeichert: ungültige Angabe bei „${place}“.`);
  }
  try {
    checkRelations(result.data.tree);
  } catch (err) {
    if (err instanceof TreeError) throw new HttpError(422, "CONTRADICTING_TREE", err.message);
    throw err;
  }
  return result.data;
}

type SaveResult = { status: "saved"; revision: number } | { status: "conflict"; current: StoredTree };

export async function loadTree(db: Db): Promise<StoredTree> {
  const [stored] = await db.query<StoredTree>("SELECT revision, tree FROM tree_state");
  return stored;
}

export async function saveTree(db: Db, body: unknown): Promise<SaveResult> {
  const { baseRevision, tree } = parseSave(body);
  // The revision check and the write are one statement, so two simultaneous
  // saves can never both succeed (docs/decisions/0001).
  const saved = await db.query<{ revision: number }>(
    `UPDATE tree_state SET tree = $1::jsonb, revision = revision + 1, updated_at = now()
     WHERE revision = $2 RETURNING revision`,
    [JSON.stringify(tree), baseRevision]
  );
  if (saved.length > 0) return { status: "saved", revision: saved[0].revision };
  return { status: "conflict", current: await loadTree(db) };
}
