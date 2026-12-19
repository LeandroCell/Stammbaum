import { callApi, toError } from "./api.js";
import type { StoredTree, Tree } from "./types.js";

export type SaveResult = { status: "saved"; revision: number } | { status: "conflict"; current: StoredTree };

// Everything the app needs to know about where trees live. `save` never
// overwrites a newer revision: it reports a conflict and changes nothing.
// Both methods reject with a readable message when storage is unavailable.
export interface TreeRepository {
  load(): Promise<StoredTree>;
  save(tree: Tree, baseRevision: number): Promise<SaveResult>;
}

export function createHttpTreeRepository(): TreeRepository {
  return {
    async load() {
      const res = await callApi("GET", "/api/tree");
      if (!res.ok) throw await toError(res);
      return (await res.json()) as StoredTree;
    },
    async save(tree, baseRevision) {
      const res = await callApi("PUT", "/api/tree", { baseRevision, tree });
      if (res.status === 409) {
        const { current } = (await res.json()) as { current: StoredTree };
        return { status: "conflict", current };
      }
      if (!res.ok) throw await toError(res);
      const { revision } = (await res.json()) as { revision: number };
      return { status: "saved", revision };
    },
  };
}

// Keeps the tree in memory until the page is closed. Used by the public demo.
export function createMemoryTreeRepository(initial: Tree): TreeRepository {
  let stored: StoredTree = { revision: 0, tree: structuredClone(initial) };
  return {
    load: async () => structuredClone(stored),
    save: async (tree, baseRevision) => {
      if (baseRevision !== stored.revision) return { status: "conflict", current: structuredClone(stored) };
      stored = { revision: baseRevision + 1, tree: structuredClone(tree) };
      return { status: "saved", revision: stored.revision };
    },
  };
}
