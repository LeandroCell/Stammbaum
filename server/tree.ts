import type { StoredTree, Tree } from "../src/data/types.js";
import type { Db } from "./db.js";
import { HttpError } from "./http.js";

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

function parseSave(body: unknown): { baseRevision: number; tree: Tree } {
  const { baseRevision, tree } = (body ?? {}) as { baseRevision?: unknown; tree?: Partial<Tree> };
  if (!Number.isInteger(baseRevision) || !Array.isArray(tree?.people) || !Array.isArray(tree.families)) {
    throw new HttpError(400, "INVALID_REQUEST", "Die Anfrage enthält keinen gültigen Stammbaum.");
  }
  return { baseRevision: baseRevision as number, tree: { people: tree.people, families: tree.families } };
}
