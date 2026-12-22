import { describe, it, expect, beforeEach, vi } from "vitest";
import { useFamilyData } from "./useFamilyData";
import { stubTreeServer } from "../test/fakeServer";

const initialState = useFamilyData.getState();
const store = () => useFamilyData.getState();
const find = (id: string) => store().people.find((p) => p.id === id);

// The store keeps unsaved edits outside its state, so start from a fresh load.
async function loadFresh() {
  useFamilyData.setState(initialState, true);
  const server = stubTreeServer();
  await store().loadTree();
  return server;
}

describe("useFamilyData edits", () => {
  beforeEach(loadFresh);

  it("shows an edit at once, before the server answers", async () => {
    const saving = store().savePerson({ id: "me", fields: { birthPlace: "Hamburg" } });
    expect(find("me")).toMatchObject({ firstName: "Max", birthPlace: "Hamburg" });
    expect(store().saveState).toBe("saving");
    await saving;
    expect(store().saveState).toBe("saved");
    expect(store().unsavedEdits).toEqual([]);
  });

  it("changes nothing when the edit isn't possible", () => {
    const { families } = store();
    expect(() => store().savePerson({ id: "me", parents: { fatherId: "child1" } })).toThrow("Nachkomme");
    expect(store().families).toBe(families);
    expect(store().unsavedEdits).toEqual([]);
  });

  it("deletes a person", async () => {
    await store().deletePerson("child1");
    expect(find("child1")).toBeUndefined();
  });

  describe("GEDCOM import", () => {
    const validGedcom = "0 HEAD\n0 @I1@ INDI\n1 NAME Erika /Muster/\n1 SEX F\n0 TRLR";

    it("sets isLoading while the import is in progress and clears it afterward", async () => {
      const file = new File([validGedcom], "test.ged");
      const promise = useFamilyData.getState().readGedcomFile(file);
      expect(useFamilyData.getState().isLoading).toBe(true);
      await promise;
      expect(useFamilyData.getState().isLoading).toBe(false);
    });

    it("replaces people and families with the imported data on success", async () => {
      const file = new File([validGedcom], "test.ged");
      await store().readGedcomFile(file);
      await store().applyImport();
      const state = useFamilyData.getState();
      expect(state.importPreview).toBeNull();
      expect(state.people).toHaveLength(1);
      expect(state.people[0]).toMatchObject({ firstName: "Erika", lastName: "Muster" });
      expect(state.error).toBeNull();
    });

    it("changes nothing before it is confirmed or when it is cancelled", async () => {
      const { people, revision } = store();
      await store().readGedcomFile(new File([validGedcom], "test.ged"));
      expect(store().importPreview).toMatchObject({ fileName: "test.ged", tree: { people: [{ firstName: "Erika" }] } });
      expect(store().people).toBe(people);
      store().cancelImport();
      await store().applyImport();
      expect(store()).toMatchObject({ people, revision, importPreview: null, unsavedEdits: [] });
    });

    it("keeps the existing data and sets an error when the file is invalid", async () => {
      const file = new File(["0 HEAD\n0 TRLR"], "empty.ged");
      await useFamilyData.getState().readGedcomFile(file);
      const state = useFamilyData.getState();
      expect(state.error).toBeInstanceOf(Error);
      expect(state.people.some((p) => p.id === "me")).toBe(true);
    });
  });

  it("clears an error", () => {
    useFamilyData.setState({ error: new Error("test") });
    store().clearError();
    expect(store().error).toBeNull();
  });
});

describe("useFamilyData network integration", () => {
  beforeEach(() => {
    useFamilyData.setState(initialState, true);
  });

  describe("loadTree", () => {
    it("reports an unreachable backend and never falls back to sample data", async () => {
      vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network error")));
      await useFamilyData.getState().loadTree();
      const state = useFamilyData.getState();
      expect(state.loadError?.message).toBe("Der Server ist nicht erreichbar.");
      expect(state.needsLogin).toBe(false);
      expect(state.people).toEqual([]);
    });

    it("shows the login screen when the backend responds 401", async () => {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 401 })));
      await useFamilyData.getState().loadTree();
      const state = useFamilyData.getState();
      expect(state.needsLogin).toBe(true);
      expect(state.loadError).toBeNull();
    });

    it("loads people/families from a reachable, authenticated backend", async () => {
      const serverPeople = [{ id: "server-1", firstName: "Erika", lastName: "Muster" }];
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(Response.json({ revision: 7, tree: { people: serverPeople, families: [] } }))
      );
      await useFamilyData.getState().loadTree();
      const state = useFamilyData.getState();
      expect(state.people).toEqual(serverPeople);
      expect(state.revision).toBe(7);
      expect(state.needsLogin).toBe(false);
    });
  });

  it("shares one request between overlapping loads, so a late answer can't undo an edit", async () => {
    const { fetchMock } = stubTreeServer();
    const { loadTree } = useFamilyData.getState();
    await Promise.all([loadTree(), loadTree()]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  describe("login", () => {
    it("loads the tree after signing in", async () => {
      const serverPeople = [{ id: "server-1", firstName: "Erika", lastName: "Muster" }];
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(Response.json({ name: "Leandro" }))
        .mockResolvedValueOnce(Response.json({ revision: 1, tree: { people: serverPeople, families: [] } }));
      vi.stubGlobal("fetch", fetchMock);

      useFamilyData.setState({ needsLogin: true });
      await useFamilyData.getState().login("Leandro", "geheim123");

      expect(useFamilyData.getState().needsLogin).toBe(false);
      expect(useFamilyData.getState().people).toEqual(serverPeople);
    });

    it("rejects with the server's message and stays on the login screen", async () => {
      const error = { code: "WRONG_CREDENTIALS", message: "Name oder Passwort ist falsch." };
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ error }, { status: 401 })));
      useFamilyData.setState({ needsLogin: true });

      await expect(useFamilyData.getState().login("Leandro", "falsch")).rejects.toThrow(error.message);
      expect(useFamilyData.getState().needsLogin).toBe(true);
    });
  });

  it("reports a tree that can't be loaded right after signing in", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(Response.json({ name: "Leandro" }))
      .mockResolvedValueOnce(new Response(null, { status: 500 }));
    vi.stubGlobal("fetch", fetchMock);
    await store().loadTree();
    await store().login("Leandro", "geheim123");
    expect(store().needsLogin).toBe(false);
    expect(store().loadError?.message).toBe("Serverfehler (500).");
  });

  it("asks to sign in when the session has ended while changing the password", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 401 })));
    await expect(store().changePassword("alt", "neu")).rejects.toThrow();
    expect(store().needsLogin).toBe(true);
  });

  describe("logout", () => {
    beforeEach(async () => {
      stubTreeServer();
      await useFamilyData.getState().loadTree();
    });

    it("shows the login screen and forgets the family", async () => {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ ok: true })));
      await useFamilyData.getState().logout();
      expect(useFamilyData.getState().needsLogin).toBe(true);
      expect(useFamilyData.getState().people).toEqual([]);
    });

    it("first finishes a save under way and takes no unsaved edit into the next sign-in", async () => {
      const { stored, fetchMock } = await loadFresh();
      const answer = fetchMock.getMockImplementation()!;
      const answered: string[] = [];
      fetchMock.mockImplementation(async (path, init) => {
        if (init?.method === "PUT") await new Promise((resolve) => setTimeout(resolve, 30));
        const response = await answer(path, init);
        answered.push(init!.method!);
        return response;
      });
      void store().savePerson({ id: "me", fields: { birthPlace: "Hamburg" } });
      await store().logout();
      expect(answered).toEqual(["PUT", "DELETE"]);
      expect((await stored.load()).revision).toBe(1);

      await loadFresh();
      stubTreeServer().fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
      await store().savePerson({ id: "me", fields: { birthPlace: "Kiel" } });
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ ok: true })));
      await store().logout();
      const next = stubTreeServer();
      await store().login("Andere Person", "geheim123");
      expect(store().unsavedEdits).toEqual([]);
      expect((await next.stored.load()).revision).toBe(0);
    });

    it("says so when the server couldn't end the session", async () => {
      vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
      await useFamilyData.getState().logout();
      expect(useFamilyData.getState().needsLogin).toBe(false);
      expect(useFamilyData.getState().error?.message).toContain("Abmelden fehlgeschlagen");
    });
  });

  describe("earlier states", () => {
    const gedcom = () => new File(["0 @I1@ INDI\n1 NAME Erika /Muster/"], "test.ged");
    const unreachable = () => Promise.reject(new TypeError("Failed to fetch"));

    it("brings back the tree from before an import, with an edit made while offline", async () => {
      const { fetchMock } = await loadFresh();
      fetchMock.mockImplementationOnce(unreachable);
      await store().savePerson({ id: "me", fields: { birthPlace: "Hamburg" } });
      const before = { people: store().people, families: store().families };
      await store().readGedcomFile(gedcom());
      await store().applyImport();
      expect(store().people).toHaveLength(1);

      const [latest] = await store().listSnapshots();
      expect(latest.peopleCount).toBe(before.people.length);
      await store().restoreSnapshot(latest.id);
      expect(store()).toMatchObject({ ...before, saveState: "saved" });
      // The revision fits, so work goes on from there.
      await store().savePerson({ id: "me", fields: { birthPlace: "Kiel" } });
      expect(store().saveState).toBe("saved");
    });

    it("replaces nothing while earlier edits can't be saved", async () => {
      const { stored, fetchMock } = await loadFresh();
      await store().savePerson({ id: "me", fields: { birthPlace: "Hamburg" } });
      const [{ id }] = await store().listSnapshots();
      fetchMock.mockImplementation(unreachable);
      await store().savePerson({ id: "me", fields: { birthPlace: "Kiel" } });
      const { people } = store();

      await store().readGedcomFile(gedcom());
      await store().applyImport();
      expect(store().error?.message).toContain("noch nicht gespeichert");
      expect(store()).toMatchObject({ people, importPreview: null, unsavedEdits: ["Max Berger geändert"] });

      await expect(store().restoreSnapshot(id)).rejects.toThrow("noch nicht gespeichert");
      expect(store().people).toBe(people);
      expect((await stored.load()).revision).toBe(1);
    });

    it("shows the newer tree instead of restoring over someone else's change", async () => {
      const { stored } = await loadFresh();
      await store().savePerson({ id: "me", fields: { birthPlace: "Hamburg" } });
      const [{ id }] = await store().listSnapshots();
      const { tree } = await stored.load();
      const theirs = { ...tree, people: tree.people.map((p) => (p.id === "me" ? { ...p, birthPlace: "Bonn" } : p)) };
      await stored.save(theirs, 1);

      await expect(store().restoreSnapshot(id)).rejects.toThrow("inzwischen einen neueren Stand");
      expect(find("me")?.birthPlace).toBe("Bonn");
      expect(store().revision).toBe(2);
      await store().restoreSnapshot(id);
      expect(find("me")?.birthPlace).toBe("Frankfurt am Main");
    });

    it("asks to sign in when the session has ended", async () => {
      await loadFresh();
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 401 })));
      await expect(store().listSnapshots()).rejects.toThrow();
      expect(store().needsLogin).toBe(true);
    });
  });

  describe("saving", () => {
    const editPlace = (id: string, birthPlace: string) => store().savePerson({ id, fields: { birthPlace } });
    const unreachable = () => Promise.reject(new TypeError("Failed to fetch"));

    it("saves overlapping edits one after another", async () => {
      const { stored } = await loadFresh();
      await Promise.all([editPlace("me", "Hamburg"), editPlace("father", "Kiel")]);

      const { tree, revision } = await stored.load();
      expect(tree.people.find((p) => p.id === "me")?.birthPlace).toBe("Hamburg");
      expect(tree.people.find((p) => p.id === "father")?.birthPlace).toBe("Kiel");
      expect(store()).toMatchObject({ revision, saveState: "saved" });
    });

    it("keeps a failed edit and saves it on retry", async () => {
      const { stored, fetchMock } = await loadFresh();
      fetchMock.mockImplementationOnce(unreachable);
      await editPlace("me", "Hamburg");
      expect(store().saveState).toBe("failed");
      expect(store().saveError?.message).toBe("Der Server ist nicht erreichbar.");
      expect(store().unsavedEdits).toEqual(["Max Berger geändert"]);
      expect(find("me")?.birthPlace).toBe("Hamburg");

      await store().retrySaving();
      expect(store()).toMatchObject({ saveState: "saved", saveError: null, unsavedEdits: [] });
      expect((await stored.load()).tree).toEqual({ people: store().people, families: store().families });
    });

    it("recognizes its own save when only the answers were lost", async () => {
      const { stored, fetchMock } = await loadFresh();
      const answer = fetchMock.getMockImplementation()!;
      fetchMock.mockImplementationOnce(async (...args) => {
        await answer(...args);
        return unreachable();
      });
      await editPlace("me", "Hamburg");
      fetchMock.mockImplementationOnce(unreachable);
      await editPlace("father", "Kiel");
      expect(store().saveState).toBe("failed");

      await store().retrySaving();
      expect(store()).toMatchObject({ saveState: "saved", revision: 2 });
      expect((await stored.load()).tree.people).toEqual(store().people);
    });

    it("can discard an edit the server keeps refusing", async () => {
      const { fetchMock } = await loadFresh();
      fetchMock.mockResolvedValueOnce(new Response(null, { status: 413 }));
      await editPlace("me", "Hamburg");
      expect(store().saveState).toBe("failed");
      await store().loadTree();
      expect(store()).toMatchObject({ saveState: "saved", saveError: null, unsavedEdits: [] });
      expect(find("me")?.birthPlace).not.toBe("Hamburg");
    });

    it("loads the tree after signing in when discarding found the session expired", async () => {
      const { fetchMock } = await loadFresh();
      fetchMock.mockImplementationOnce(unreachable);
      await editPlace("me", "Hamburg");
      fetchMock.mockResolvedValueOnce(new Response(null, { status: 401 }));
      await store().loadTree();
      await store().login("Leandro", "geheim123");
      expect(store()).toMatchObject({ hasLoaded: true, saveState: "saved", unsavedEdits: [] });
    });

    it("gives up on a server that never answers", async () => {
      const { fetchMock } = await loadFresh();
      vi.spyOn(AbortSignal, "timeout").mockReturnValueOnce(AbortSignal.abort());
      fetchMock.mockImplementationOnce((_path, init) =>
        init?.signal?.aborted ? unreachable() : new Promise(() => {})
      );
      await editPlace("me", "Hamburg");
      expect(store().saveState).toBe("failed");
    });

    it("still has the edit after the session expired and the user signed in again", async () => {
      const { stored, fetchMock } = await loadFresh();
      fetchMock.mockResolvedValueOnce(new Response(null, { status: 401 }));
      await editPlace("me", "Hamburg");
      expect(store().needsLogin).toBe(true);

      fetchMock.mockResolvedValueOnce(Response.json({ name: "Leandro" }));
      await store().login("Leandro", "geheim123");
      expect(store()).toMatchObject({ needsLogin: false, saveState: "saved" });
      expect((await stored.load()).tree.people.find((p) => p.id === "me")?.birthPlace).toBe("Hamburg");
    });

    describe("after someone else saved first", () => {
      // Meanwhile: Max died in Bonn, and Thomas was born in Bremen.
      async function createConflict(theirs = (people: typeof initialState.people) =>
        people.map((p) =>
          p.id === "me" ? { ...p, deathPlace: "Bonn" } : p.id === "father" ? { ...p, birthPlace: "Bremen" } : p
        )) {
        const server = await loadFresh();
        const { tree } = await server.stored.load();
        await server.stored.save({ ...tree, people: theirs(tree.people) }, 0);
        await editPlace("me", "Hamburg");
        expect(store()).toMatchObject({ saveState: "conflict", unsavedEdits: ["Max Berger geändert"] });
        expect(find("me")?.birthPlace).toBe("Hamburg");
        expect((await server.stored.load()).revision).toBe(1);
        return server;
      }

      it("keeps both people's changes on request", async () => {
        const { stored } = await createConflict();
        await store().resolveConflict("keepMine");
        expect(store().saveState).toBe("saved");
        const { tree } = await stored.load();
        expect(tree.people.find((p) => p.id === "me")).toMatchObject({ birthPlace: "Hamburg", deathPlace: "Bonn" });
        expect(tree.people.find((p) => p.id === "father")?.birthPlace).toBe("Bremen");
        expect(store().people).toEqual(tree.people);
      });

      it("drops the own edit on request", async () => {
        const { stored } = await createConflict();
        await store().resolveConflict("discardMine");
        expect(store()).toMatchObject({ saveState: "saved", unsavedEdits: [], revision: 1 });
        expect(store().people).toEqual((await stored.load()).tree.people);
        await editPlace("me", "Kiel");
        expect(store().saveState).toBe("saved");
      });

      it("saves nothing further until the user has decided", async () => {
        const { stored } = await createConflict();
        await editPlace("mother", "Kiel");
        await store().retrySaving();
        expect((await stored.load()).revision).toBe(1);
        expect(store()).toMatchObject({ saveState: "conflict" });
        expect(store().unsavedEdits).toHaveLength(2);
      });

      it("explains beforehand which own edit no longer fits", async () => {
        await createConflict((people) => people.filter((p) => p.id !== "me" && p.id !== "partner"));
        expect(store().conflict).toEqual({
          fitting: [],
          dropped: [{ label: "Max Berger geändert", reason: "Die bearbeitete Person gibt es nicht mehr." }],
          replacesTree: false,
        });
        await store().resolveConflict("keepMine");
        expect(store()).toMatchObject({ saveState: "saved", conflict: null, unsavedEdits: [], revision: 1 });
      });

      it("warns when an own import would replace everything", async () => {
        const server = await loadFresh();
        await server.stored.save((await server.stored.load()).tree, 0);
        await store().readGedcomFile(new File(["0 @I1@ INDI\n1 NAME Erika /Muster/"], "test.ged"));
        await store().applyImport();
        expect(store().conflict?.replacesTree).toBe(true);
      });
    });
  });
});
