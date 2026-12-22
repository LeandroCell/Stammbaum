import { vi } from "vitest";
import { families, people } from "../data/sampleData";
import { createMemoryTreeRepository } from "../data/treeRepository";
import type { Tree } from "../data/types";

// Postgres returns object keys in its own order.
function reorderKeys<T>(value: T): T {
  return JSON.parse(JSON.stringify(value), (_key, part) =>
    part && typeof part === "object" && !Array.isArray(part) ? Object.fromEntries(Object.entries(part).reverse()) : part
  );
}

// Answers like the real server, starting with the sample family.
export function stubTreeServer(initial: Tree = { people, families }) {
  const stored = createMemoryTreeRepository(initial);
  const fetchMock = vi.fn(async (path: string, init?: RequestInit) => {
    if (path === "/api/snapshots") return Response.json(await stored.listSnapshots());
    if (path === "/api/restorations") {
      const { snapshotId, baseRevision } = JSON.parse(init!.body as string);
      const { status, current } = await stored.restore(snapshotId, baseRevision);
      return status === "conflict" ? Response.json({ current }, { status: 409 }) : Response.json(current);
    }
    if (init?.method !== "PUT") return Response.json(reorderKeys(await stored.load()));
    const { tree, baseRevision, replacesTree } = JSON.parse(init.body as string);
    const result = await stored.save(tree, baseRevision, replacesTree);
    return Response.json(reorderKeys(result), { status: result.status === "conflict" ? 409 : 200 });
  });
  vi.stubGlobal("fetch", fetchMock);
  return { stored, fetchMock };
}
