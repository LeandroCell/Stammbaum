// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createHttpTreeRepository,
  createMemoryTreeRepository,
  NotSignedInError,
  type TreeRepository,
} from "../src/data/treeRepository.js";
import type { Tree } from "../src/data/types.js";
import { createApp, type User } from "./app.js";
import { createTestDb } from "./testDb.js";

const empty: Tree = { people: [], families: [] };
const withErika: Tree = { people: [{ id: "p1", firstName: "Erika", lastName: "Muster" }], families: [] };

async function httpRepository(user: User | null = { id: "u1", name: "test" }): Promise<TreeRepository> {
  const app = createApp({ db: await createTestDb(), authenticate: async () => user });
  vi.stubGlobal("fetch", (path: string, init?: RequestInit) => app(new Request(`http://localhost${path}`, init)));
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
    const repository = await httpRepository(null);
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
