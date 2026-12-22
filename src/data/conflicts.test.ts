import { beforeEach, describe, expect, it } from "vitest";
import { personToFormValues, toPersonEdit, type PersonFormValues } from "../components/PersonForm/personFormValues";
import { parentsOf, savePerson } from "../domain/editTree";
import { stubTreeServer } from "../test/fakeServer";
import type { Tree } from "./types";
import { useFamilyData } from "./useFamilyData";

const initialState = useFamilyData.getState();
const store = () => useFamilyData.getState();
let server: ReturnType<typeof stubTreeServer>;

// Like filling in the form in one browser window, based on what it shows.
function fillIn(tree: Tree, id: string, change: Partial<PersonFormValues>) {
  const before = personToFormValues(tree.people.find((p) => p.id === id)!, tree);
  return toPersonEdit(id, before, { ...before, ...change });
}
const mine = (id: string, change: Partial<PersonFormValues>) => store().savePerson(fillIn(store(), id, change));

async function theirs(edit: (tree: Tree) => Tree) {
  const { tree, revision } = await server.stored.load();
  await server.stored.save(edit(tree), revision);
}
const theirForm = (id: string, change: Partial<PersonFormValues>) =>
  theirs((tree) => savePerson(tree, fillIn(tree, id, change)));

const saved = async () => (await server.stored.load()).tree;
const savedPerson = async (id: string) => (await saved()).people.find((p) => p.id === id);
const gedcom = (...names: string[]) =>
  new File([names.map((name, i) => `0 @I${i + 1}@ INDI\n1 NAME ${name}`).join("\n")], "test.ged");

describe("taking over one's own edits after a conflict", () => {
  beforeEach(async () => {
    useFamilyData.setState(initialState, true);
    server = stubTreeServer();
    await store().loadTree();
  });

  it.each([
    ["photos", { id: "a", url: "https://example.com/a.jpg" }, { id: "b", url: "https://example.com/b.jpg" }],
    ["sources", { id: "a", title: "Urkunde" }, { id: "b", title: "Brief" }],
    [
      "documents",
      { id: "a", title: "A", url: "https://example.com/a.pdf" },
      { id: "b", title: "B", url: "https://example.com/b.pdf" },
    ],
  ])("keeps the %s both added to the same person", async (list, a, b) => {
    await theirForm("me", { [list]: [b] });
    await mine("me", { [list]: [a] });
    await store().resolveConflict("keepMine");
    expect((await savedPerson("me"))![list as "photos"]).toEqual([b, a]);
  });

  it("keeps the child both gave a parent", async () => {
    await mine("me", { fatherId: "", motherId: "" });
    await theirForm("father", { childIds: ["sibling1", "me"] });
    await mine("mother", { childIds: ["sibling1", "me"] });
    await store().resolveConflict("keepMine");
    expect(parentsOf(await saved(), "me")).toEqual({ fatherId: "father", motherId: "mother" });
  });

  it("changes and removes only the chosen entries of a list", async () => {
    const source = (id: string, title: string) => ({ id, title });
    await mine("me", { sources: [source("a", "A"), source("b", "B"), source("c", "C")] });
    await theirForm("me", { sources: [source("a", "A"), source("b", "B"), source("c", "C"), source("d", "D")] });
    await mine("me", { sources: [source("a", "Neu"), source("c", "C")] });
    await store().resolveConflict("keepMine");
    expect((await savedPerson("me"))!.sources).toEqual([source("a", "Neu"), source("c", "C"), source("d", "D")]);
  });

  it("doesn't bring back an uploaded photo they removed, but says so", async () => {
    const photo = (id: string, caption?: string) => ({ id, url: `/api/files/${id.repeat(8)}-0000-4000-8000-000000000000`, caption });
    await mine("me", { photos: [photo("a")] });
    await theirForm("me", { photos: [] });
    await mine("me", { photos: [photo("a", "Am Hof")] });
    expect(store().conflict).toMatchObject({
      fitting: [],
      dropped: [{ label: "Max Berger geändert", reason: expect.stringContaining("inzwischen entfernt") }],
    });
    await store().resolveConflict("keepMine");

    await theirForm("me", { birthPlace: "Bremen" });
    await mine("me", { photos: [photo("b")] });
    await store().resolveConflict("keepMine");
    expect((await savedPerson("me"))!.photos).toEqual([photo("b")]);
  });

  it("keeps their father when only the mother was changed here", async () => {
    await theirForm("me", { fatherId: "pgf" });
    await mine("me", { motherId: "mgm" });
    await store().resolveConflict("keepMine");
    expect(parentsOf(await saved(), "me")).toEqual({ fatherId: "pgf", motherId: "mgm" });
  });

  it("prefers the own mother when both changed her", async () => {
    await theirForm("me", { motherId: "pgm" });
    await mine("me", { motherId: "mgm" });
    await store().resolveConflict("keepMine");
    expect(parentsOf(await saved(), "me")).toEqual({ fatherId: "father", motherId: "mgm" });
  });

  it("never mistakes a person from another import for the own one", async () => {
    await store().readGedcomFile(gedcom("Anna /Alt/", "Bert /Alt/"));
    await store().applyImport();
    const bert = store().people.find((p) => p.firstName === "Bert")!;
    const other = stubTreeServer(await saved());
    useFamilyData.setState(initialState, true);
    await store().loadTree();
    await store().readGedcomFile(gedcom("Dora /Neu/", "Cora /Neu/"));
    await store().applyImport();
    expect((await other.stored.load()).tree.people.map((p) => p.id)).not.toContain(bert.id);
  });

  it("doesn't double a new person whose saving went unanswered", async () => {
    const answer = server.fetchMock.getMockImplementation()!;
    server.fetchMock.mockImplementationOnce(async (...args) => {
      await answer(...args);
      throw new TypeError("Failed to fetch");
    });
    const nina = { id: "nina", isNew: true, fields: { firstName: "Nina", lastName: "Berger" } };
    await store().savePerson(nina);
    await theirForm("nina", { birthPlace: "Bremen" });
    await store().retrySaving();
    await store().resolveConflict("keepMine");
    expect(store().saveState).toBe("saved");
    expect((await saved()).people.filter((p) => p.id === "nina")).toHaveLength(1);
    expect((await savedPerson("nina"))!.birthPlace).toBe("Bremen");
  });

  it("takes over what still fits when another edit doesn't", async () => {
    await theirs((tree) => ({
      people: tree.people.filter((p) => p.id !== "child1"),
      families: tree.families.map((f) => ({ ...f, childrenIds: f.childrenIds.filter((id) => id !== "child1") })),
    }));
    await mine("child1", { birthPlace: "Kiel" });
    await mine("me", { birthPlace: "Hamburg" });
    await store().resolveConflict("keepMine");
    expect(store().saveState).toBe("saved");
    expect((await savedPerson("me"))!.birthPlace).toBe("Hamburg");
    expect(await savedPerson("child1")).toBeUndefined();
  });
});

describe("edits the server would refuse", () => {
  beforeEach(async () => {
    useFamilyData.setState(initialState, true);
    server = stubTreeServer();
    await store().loadTree();
  });

  it("never reach the tree from an import", async () => {
    const before = store().people;
    const person = "0 @I1@ INDI\n1 NAME Anna /Alt/";
    for (const text of [`${person}\n${person}`, `${person}\n1 BIRT\n2 PLAC ${"x".repeat(301)}`]) {
      await store().readGedcomFile(new File([text], "test.ged"));
      expect(store().error).not.toBeNull();
      expect(store().importPreview).toBeNull();
      expect(store().people).toBe(before);
    }
    expect(store().error!.message).toContain("Anna Alt");
    expect(store().saveState).toBe("saved");
  });

  it("are refused in the form with the field's name", () => {
    expect(() => mine("me", { birthPlace: "x".repeat(301) })).toThrow("„Geburtsort“");
    expect(store().unsavedEdits).toEqual([]);
  });
});
