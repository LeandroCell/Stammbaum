import type { StoredTree, Tree } from "./types.js";

export type SaveResult = { status: "saved"; revision: number } | { status: "conflict"; current: StoredTree };

export class NotSignedInError extends Error {}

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
      const res = await request({});
      if (!res.ok) throw await toError(res);
      return (await res.json()) as StoredTree;
    },
    async save(tree, baseRevision) {
      const res = await request({
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ baseRevision, tree }),
      });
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

async function request(init: RequestInit): Promise<Response> {
  const res = await fetch("/api/tree", init).catch(() => {
    throw new Error("Der Server ist nicht erreichbar.");
  });
  if (res.status === 401) throw new NotSignedInError("Nicht angemeldet.");
  return res;
}

async function toError(res: Response): Promise<Error> {
  const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
  return new Error(body?.error?.message ?? `Serverfehler (${res.status}).`);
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
