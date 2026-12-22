import { z } from "zod";
import type { Snapshot, StoredTree, Tree } from "../src/data/types.js";
import { TreeError } from "../src/domain/editTree.js";
import { checkRelations, treeSchema } from "../src/domain/treeSchema.js";
import type { Db } from "./db.js";
import { HttpError } from "./http.js";

const MAX_SNAPSHOTS = 50;

const save = z.strictObject({
  baseRevision: z.int().min(0),
  tree: treeSchema,
  // An import: the state before is kept in any case.
  replacesTree: z.boolean().optional(),
});
const restoration = z.strictObject({ baseRevision: z.int().min(0), snapshotId: z.int32().min(1) });

export function parseSave(body: unknown): { baseRevision: number; tree: Tree; replacesTree?: boolean } {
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

// Checking the revision, keeping the state before and writing are one
// statement, so two simultaneous saves can never both succeed and no state is
// replaced without its backup (docs/decisions/0001).
//
// `newTree` selects the tree to write and joins `base`. That way every writer
// locks tree_state before any snapshot, and none waits for another in a circle.
function replaceTree(newTree: string): string {
  return `
    WITH base AS (
      SELECT * FROM tree_state WHERE revision = $1 FOR UPDATE
    ), new AS (
      ${newTree}
    ), written AS (
      UPDATE tree_state SET tree = new.tree, revision = revision + 1, updated_at = now(), updated_by = $2
      FROM new RETURNING revision
    ), kept AS (
      INSERT INTO tree_snapshots (tree, saved_at, saved_by)
      SELECT base.tree, base.updated_at, base.updated_by FROM base, written
      WHERE $3 OR base.updated_by IS DISTINCT FROM $2
        OR NOT EXISTS (SELECT FROM tree_snapshots WHERE created_at > now() - interval '15 minutes')
      RETURNING id
    ), dropped AS (
      -- Doesn't see the one just added, hence one less.
      DELETE FROM tree_snapshots
      WHERE EXISTS (SELECT FROM kept)
        AND id IN (SELECT id FROM tree_snapshots ORDER BY id DESC OFFSET ${MAX_SNAPSHOTS - 1})
    )
    SELECT revision FROM written`;
}

export async function saveTree(db: Db, userName: string, body: unknown): Promise<SaveResult> {
  const { baseRevision, tree, replacesTree = false } = parseSave(body);
  const [saved] = await db.query<{ revision: number }>(replaceTree("SELECT $4::jsonb AS tree FROM base"), [
    baseRevision,
    userName,
    replacesTree,
    JSON.stringify(tree),
  ]);
  if (saved) return { status: "saved", revision: saved.revision };
  return { status: "conflict", current: await loadTree(db) };
}

export async function listSnapshots(db: Db): Promise<Snapshot[]> {
  return db.query<Snapshot>(
    `SELECT id, saved_at AS "savedAt", saved_by AS "savedBy", jsonb_array_length(tree->'people') AS "peopleCount"
     FROM tree_snapshots ORDER BY id DESC`
  );
}

type RestoreResult = { status: "restored" | "conflict"; current: StoredTree };

export async function restoreSnapshot(db: Db, userName: string, body: unknown): Promise<RestoreResult> {
  const parsed = restoration.safeParse(body);
  if (!parsed.success) throw new HttpError(400, "INVALID_REQUEST", "Die Anfrage ist unvollständig.");
  const { baseRevision, snapshotId } = parsed.data;
  // Locked, so that nobody deletes the snapshot and its files meanwhile.
  const chosen = "SELECT chosen.tree FROM base, tree_snapshots AS chosen WHERE chosen.id = $4 FOR SHARE OF chosen";
  const [restored] = await db.query(replaceTree(chosen), [baseRevision, userName, true, snapshotId]);
  const current = await loadTree(db);
  if (restored) return { status: "restored", current };
  if (current.revision !== baseRevision) return { status: "conflict", current };
  throw new HttpError(404, "NOT_FOUND", "Diesen Stand gibt es nicht mehr.");
}
