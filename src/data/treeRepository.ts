import { callApi, toError } from "./api.js";
import type { Snapshot, StoredTree, Tree } from "./types.js";

export type SaveResult = { status: "saved"; revision: number } | { status: "conflict"; current: StoredTree };
export type RestoreResult = { status: "restored" | "conflict"; current: StoredTree };

// Everything the app needs to know about where trees live. `save` never
// overwrites a newer revision: it reports a conflict and changes nothing.
// All methods reject with a readable message when storage is unavailable.
export interface TreeRepository {
  load(): Promise<StoredTree>;
  // `replacesTree` marks an import, before which the old tree is always kept.
  save(tree: Tree, baseRevision: number, replacesTree?: boolean): Promise<SaveResult>;
  // Newest first.
  listSnapshots(): Promise<Snapshot[]>;
  // Keeps the current tree as a snapshot, too.
  restore(snapshotId: number, baseRevision: number): Promise<RestoreResult>;
  // For good, together with the files only they had.
  deleteSnapshots(): Promise<void>;
}

export function createHttpTreeRepository(): TreeRepository {
  return {
    async load() {
      const res = await callApi("GET", "/api/tree");
      if (!res.ok) throw await toError(res);
      return (await res.json()) as StoredTree;
    },
    async save(tree, baseRevision, replacesTree) {
      const res = await callApi("PUT", "/api/tree", { baseRevision, tree, replacesTree });
      if (res.status === 409) {
        const { current } = (await res.json()) as { current: StoredTree };
        return { status: "conflict", current };
      }
      if (!res.ok) throw await toError(res);
      const { revision } = (await res.json()) as { revision: number };
      return { status: "saved", revision };
    },
    async listSnapshots() {
      const res = await callApi("GET", "/api/snapshots");
      if (!res.ok) throw await toError(res);
      return (await res.json()) as Snapshot[];
    },
    async restore(snapshotId, baseRevision) {
      const res = await callApi("POST", "/api/restorations", { snapshotId, baseRevision });
      if (res.status === 409) {
        const { current } = (await res.json()) as { current: StoredTree };
        return { status: "conflict", current };
      }
      if (!res.ok) throw await toError(res);
      return { status: "restored", current: (await res.json()) as StoredTree };
    },
    async deleteSnapshots() {
      const res = await callApi("DELETE", "/api/snapshots");
      if (!res.ok) throw await toError(res);
    },
  };
}

const SNAPSHOT_INTERVAL_MS = 15 * 60_000;
const MAX_SNAPSHOTS = 50;

// Keeps the tree in memory until the page is closed. Used by the public demo.
export function createMemoryTreeRepository(initial: Tree): TreeRepository {
  let stored: StoredTree = { revision: 0, tree: structuredClone(initial) };
  let savedAt = Date.now();
  let snapshots: (Snapshot & { tree: Tree; createdAt: number })[] = [];
  let lastSnapshotId = 0;

  function replaceTree(tree: Tree, mustKeep: boolean) {
    const now = Date.now();
    if (mustKeep || !snapshots.some(({ createdAt }) => createdAt > now - SNAPSHOT_INTERVAL_MS)) {
      const kept = {
        id: ++lastSnapshotId,
        savedAt: new Date(savedAt).toISOString(),
        savedBy: null,
        peopleCount: stored.tree.people.length,
        tree: stored.tree,
        createdAt: now,
      };
      snapshots = [kept, ...snapshots].slice(0, MAX_SNAPSHOTS);
    }
    stored = { revision: stored.revision + 1, tree: structuredClone(tree) };
    savedAt = now;
  }

  return {
    load: async () => structuredClone(stored),
    save: async (tree, baseRevision, replacesTree = false) => {
      if (baseRevision !== stored.revision) return { status: "conflict", current: structuredClone(stored) };
      replaceTree(tree, replacesTree);
      return { status: "saved", revision: stored.revision };
    },
    listSnapshots: async () => snapshots.map(({ tree: _tree, createdAt: _createdAt, ...snapshot }) => snapshot),
    restore: async (snapshotId, baseRevision) => {
      if (baseRevision !== stored.revision) return { status: "conflict", current: structuredClone(stored) };
      const chosen = snapshots.find(({ id }) => id === snapshotId);
      if (!chosen) throw new Error("Diesen Stand gibt es nicht mehr.");
      replaceTree(chosen.tree, true);
      return { status: "restored", current: structuredClone(stored) };
    },
    deleteSnapshots: async () => {
      snapshots = [];
    },
  };
}
