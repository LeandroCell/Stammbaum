// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createHttpTreeRepository,
  createMemoryTreeRepository,
  type TreeRepository,
} from "../src/data/treeRepository.js";
import { NotSignedInError } from "../src/data/api.js";
import type { Tree } from "../src/data/types.js";
import { createSignedInClient, createTestClient } from "./testClient.js";
import { createTestDb } from "./testDb.js";

const empty: Tree = { people: [], families: [] };
const withErika: Tree = { people: [{ id: "p1", firstName: "Erika", lastName: "Muster" }], families: [] };

async function httpRepository(createClient = createSignedInClient): Promise<TreeRepository> {
  const call = await createClient(await createTestDb());
  vi.stubGlobal("fetch", (path: string, init: RequestInit = {}) =>
    call(init.method ?? "GET", path, { body: init.body ?? undefined })
  );
  return createHttpTreeRepository();
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe.each([
  ["server", () => httpRepository()],
  ["demo", async () => createMemoryTreeRepository(empty)],
])("TreeRepository: %s", (_name, create) => {
  it("starts empty and returns what was saved", async () => {
    const repository = await create();
    expect(await repository.load()).toEqual({ revision: 0, tree: empty });
    expect(await repository.save(withErika, 0)).toEqual({ status: "saved", revision: 1 });
    expect(await repository.load()).toEqual({ revision: 1, tree: withErika });
  });

  it("reports a conflict instead of overwriting a newer revision", async () => {
    const repository = await create();
    await repository.save(withErika, 0);
    expect(await repository.save(empty, 0)).toEqual({
      status: "conflict",
      current: { revision: 1, tree: withErika },
    });
    expect((await repository.load()).tree).toEqual(withErika);
  });

  it("brings back the tree an import replaced", async () => {
    const repository = await create();
    await repository.save(withErika, 0);
    await repository.save(empty, 1, true);
    const [replaced, first] = await repository.listSnapshots();
    expect(replaced).toMatchObject({ peopleCount: 1, savedAt: expect.stringMatching(/^\d{4}-.*Z$/) });
    expect(first.peopleCount).toBe(0);

    const restored = { revision: 3, tree: withErika };
    expect(await repository.restore(replaced.id, 2)).toEqual({ status: "restored", current: restored });
    expect(await repository.load()).toEqual(restored);
    expect(await repository.listSnapshots()).toHaveLength(3);
  });

  it("deletes all earlier states and leaves the tree alone", async () => {
    const repository = await create();
    await repository.save(withErika, 0);
    await repository.deleteSnapshots();
    expect(await repository.listSnapshots()).toEqual([]);
    expect(await repository.load()).toEqual({ revision: 1, tree: withErika });
  });

  it("restores nothing over a newer revision or from a missing snapshot", async () => {
    const repository = await create();
    await repository.save(withErika, 0);
    const [{ id }] = await repository.listSnapshots();
    const current = { revision: 1, tree: withErika };
    expect(await repository.restore(id, 0)).toEqual({ status: "conflict", current });
    await expect(repository.restore(4711, 1)).rejects.toThrow("Diesen Stand gibt es nicht mehr.");
    expect(await repository.load()).toEqual(current);
  });
});

describe("server TreeRepository failures", () => {
  it("tells a missing session apart from other errors", async () => {
    const repository = await httpRepository(async (db) => createTestClient(db));
    await expect(repository.load()).rejects.toBeInstanceOf(NotSignedInError);
    await expect(repository.save(empty, 0)).rejects.toBeInstanceOf(NotSignedInError);
  });

  it("explains that the server can't be reached", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("Failed to fetch")));
    await expect(createHttpTreeRepository().load()).rejects.toThrow("Der Server ist nicht erreichbar.");
  });

  it("stays readable when an error response isn't JSON", async () => {
    vi.stubGlobal("fetch", async () => new Response("<html>Bad gateway</html>", { status: 502 }));
    await expect(createHttpTreeRepository().load()).rejects.toThrow("Serverfehler (502).");
  });
});
