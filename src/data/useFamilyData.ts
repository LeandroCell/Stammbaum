import { create } from "zustand";
import { deletePerson, hasAncestryLoop, type PersonEdit, savePerson } from "../domain/editTree";
import { changePassword, signIn, signOut } from "./account";
import { NotSignedInError } from "./api";
import { parseGedcom } from "./gedcomImport";
import { repository } from "./repository";
import type { Family, Person, StoredTree, Tree } from "./types";

// "conflict": someone else saved first; nothing is saved until the user
// decides through resolveConflict.
export type SaveState = "saved" | "saving" | "failed" | "conflict";

interface FamilyDataState {
  people: Person[];
  families: Family[];
  revision: number;
  // False until the tree has arrived. Editing before that would be based on
  // an empty tree, and the late answer would then discard the edit.
  hasLoaded: boolean;
  isLoading: boolean;
  // Set when the tree could not be loaded at all.
  loadError: Error | null;
  saveState: SaveState;
  // Why saving failed, or why the edits don't fit onto the newer tree.
  saveError: Error | null;
  // What the edits not saved yet did, oldest first.
  unsavedEdits: string[];
  // Anything else that went wrong, such as an import.
  error: Error | null;
  needsLogin: boolean;
  loadTree: () => Promise<void>;
  login: (name: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  // Shows the login screen but keeps unsaved edits, unlike logout.
  requireLogin: () => void;
  // Rejects with a message for the user.
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  // Both show at once and then save. They throw a TreeError, changing
  // nothing, when the edit isn't possible.
  savePerson: (edit: PersonEdit) => Promise<void>;
  deletePerson: (personId: string) => Promise<void>;
  importGedcomFile: (file: File) => Promise<void>;
  retrySaving: () => Promise<void>;
  resolveConflict: (choice: "keepMine" | "discardMine") => Promise<void>;
  clearError: () => void;
}

interface Edit {
  label: string;
  apply: (tree: Tree) => Tree;
}

const signedOut = {
  people: [],
  families: [],
  revision: 0,
  hasLoaded: false,
  isLoading: false,
  loadError: null,
  saveState: "saved" as const,
  saveError: null,
  unsavedEdits: [],
  error: null,
  needsLogin: false,
};

// ponytail: FileReader instead of the newer Blob.text() — both work in
// every real browser, but this project's test environment (jsdom) doesn't
// implement Blob.text() yet, and FileReader is the one that's testable
// there too.
function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error ?? new Error("Datei konnte nicht gelesen werden."));
    reader.readAsText(file);
  });
}

const toError = (err: unknown) => (err instanceof Error ? err : new Error("Unbekannter Fehler."));

// The database returns object keys in its own order.
function isSameTree(a: Tree, b: Tree): boolean {
  const sortKeys = (_key: string, value: unknown) =>
    value && typeof value === "object" && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).sort(([x], [y]) => (x < y ? -1 : 1)))
      : value;
  return JSON.stringify(a, sortKeys) === JSON.stringify(b, sortKeys);
}

export const useFamilyData = create<FamilyDataState>((set, get) => {
  // Edits the server hasn't confirmed. Kept as functions, so they can be
  // repeated on a newer tree (docs/decisions/0001).
  let unsaved: Edit[] = [];
  // Saves whose answer never arrived: one of them may have succeeded.
  let unanswered: { tree: Tree; edits: Edit[] }[] = [];
  let newerTree: StoredTree | undefined;
  let currentLoad: Promise<void> | undefined;
  let currentSave: Promise<void> | undefined;

  function setUnsaved(edits: Edit[]) {
    unsaved = edits;
    set({ unsavedEdits: edits.map((edit) => edit.label) });
  }

  function reset() {
    unanswered = [];
    newerTree = undefined;
    setUnsaved([]);
  }

  async function load() {
    set({ hasLoaded: false, isLoading: true, error: null, loadError: null });
    try {
      const { tree, revision } = await repository.load();
      reset();
      set({ ...tree, revision, hasLoaded: true, isLoading: false, needsLogin: false, saveState: "saved" });
    } catch (err) {
      if (err instanceof NotSignedInError) set({ isLoading: false, needsLogin: true });
      else set({ isLoading: false, needsLogin: false, loadError: toError(err) });
    }
  }

  function edit(label: string, apply: Edit["apply"]): Promise<void> {
    const { people, families } = get();
    set(apply({ people, families }));
    setUnsaved([...unsaved, { label, apply }]);
    return save();
  }

  // One save at a time: each needs the revision the previous one returned.
  function save(): Promise<void> {
    currentSave ??= saveAll().finally(() => (currentSave = undefined));
    return currentSave;
  }

  async function saveAll() {
    if (newerTree) return;
    set({ saveState: "saving", saveError: null });
    try {
      while (unsaved.length > 0) {
        const { people, families, revision } = get();
        const sent = { tree: { people, families }, edits: unsaved };
        const earlier = unanswered;
        unanswered = [...earlier, sent];
        const result = await repository.save(sent.tree, revision);
        unanswered = [];

        if (result.status === "saved") {
          confirm(sent.edits, result.revision);
          continue;
        }
        const { current } = result;
        const lost = earlier.find((attempt) => isSameTree(attempt.tree, current.tree));
        if (!lost) {
          newerTree = current;
          set({ saveState: "conflict" });
          return;
        }
        // Not someone else's change but our own save, whose answer was lost.
        confirm(lost.edits, current.revision);
      }
      set({ saveState: "saved" });
    } catch (err) {
      set({ saveState: "failed", saveError: toError(err), needsLogin: err instanceof NotSignedInError });
    }
  }

  function confirm(edits: Edit[], revision: number) {
    set({ revision });
    setUnsaved(unsaved.filter((edit) => !edits.includes(edit)));
  }

  return {
    ...signedOut,

    loadTree: () => {
      currentLoad ??= load().finally(() => (currentLoad = undefined));
      return currentLoad;
    },

    login: async (name, password) => {
      await signIn(name, password);
      set({ needsLogin: false });
      // After an expired session, edits may still be waiting.
      await (unsaved.length > 0 ? save() : get().loadTree());
    },

    logout: async () => {
      await currentSave;
      try {
        await signOut();
      } catch (err) {
        // Without the server the session stays open, so don't pretend otherwise.
        if (!(err instanceof NotSignedInError)) {
          set({ error: new Error(`Abmelden fehlgeschlagen. ${toError(err).message}`) });
          return;
        }
      }
      reset();
      set({ ...signedOut, needsLogin: true });
    },

    requireLogin: () => set({ needsLogin: true }),

    changePassword: async (currentPassword, newPassword) => {
      try {
        await changePassword(currentPassword, newPassword);
      } catch (err) {
        if (err instanceof NotSignedInError) get().requireLogin();
        throw err;
      }
    },

    savePerson: (personEdit) => {
      const before = get().people.find((p) => p.id === personEdit.id);
      const { firstName, lastName } = { ...before, ...personEdit.fields };
      const label = `${firstName} ${lastName} ${before ? "geändert" : "angelegt"}`;
      return edit(label, (tree) => savePerson(tree, personEdit));
    },

    deletePerson: (personId) => {
      const person = get().people.find((p) => p.id === personId);
      return edit(`${person?.firstName} ${person?.lastName} gelöscht`, (tree) => deletePerson(tree, personId));
    },

    // ponytail: a GEDCOM import replaces the whole tree rather than merging
    // it into the current one — the file represents a complete, independent
    // family tree, and there's no reliable way to match its ids against ours.
    importGedcomFile: async (file) => {
      set({ isLoading: true, error: null });
      try {
        const imported = parseGedcom(await readFileAsText(file));
        if (hasAncestryLoop(imported.families)) {
          throw new Error("Die Datei enthält widersprüchliche Beziehungen: Jemand ist sein eigener Vorfahre.");
        }
        set({ isLoading: false });
        await edit("Ganzen Stammbaum durch einen Import ersetzt", () => imported);
      } catch (err) {
        set({ isLoading: false, error: toError(err) });
      }
    },

    retrySaving: save,

    resolveConflict: async (choice) => {
      if (!newerTree) return;
      const { tree, revision } = newerTree;
      if (choice === "discardMine") {
        reset();
        set({ ...tree, revision, saveState: "saved", saveError: null });
        return;
      }
      try {
        const merged = unsaved.reduce((current, { apply }) => apply(current), tree);
        newerTree = undefined;
        set({ ...merged, revision });
        await save();
      } catch (err) {
        set({ saveError: toError(err) });
      }
    },

    clearError: () => set({ error: null }),
  };
});
