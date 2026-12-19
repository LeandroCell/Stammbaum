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
