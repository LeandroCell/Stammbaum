import { vi } from "vitest";
import { families, people } from "../data/sampleData";
import { createMemoryTreeRepository } from "../data/treeRepository";
import type { Tree } from "../data/types";

// Answers /api/tree like the real server, starting with the sample family.
export function stubTreeServer(initial: Tree = { people, families }) {
  const stored = createMemoryTreeRepository(initial);
  const fetchMock = vi.fn(async (_path: string, init?: RequestInit) => {
    if (init?.method !== "PUT") return Response.json(await stored.load());
    const { tree, baseRevision } = JSON.parse(init.body as string);
    const result = await stored.save(tree, baseRevision);
    return Response.json(result, { status: result.status === "conflict" ? 409 : 200 });
  });
  vi.stubGlobal("fetch", fetchMock);
  return { stored, fetchMock };
}
