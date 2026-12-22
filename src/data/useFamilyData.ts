import { create } from "zustand";
import { deletePerson, type PersonEdit, savePerson } from "../domain/editTree";
import { checkTree } from "../domain/treeSchema";
import { changePassword, signIn, signOut } from "./account";
import { NotSignedInError } from "./api";
import { parseGedcom } from "./gedcomImport";
import { decodeGedcom } from "./gedcomText";
import { prepareUpload, type UploadKind } from "./prepareUpload";
import { readBytes } from "./readBytes";
import { fileStore, repository } from "./repository";
import type { Family, Person, Snapshot, StoredTree, Tree } from "./types";
import { nameOf } from "../domain/names";

// "conflict": someone else saved first; nothing is saved until the user
// decides through resolveConflict.
export type SaveState = "saved" | "saving" | "failed" | "conflict";

// What taking over the own edits would do to the newer tree.
export interface Conflict {
  fitting: string[];
  // Edits that no longer fit, such as of a person deleted meanwhile.
  dropped: { label: string; reason: string }[];
  // An import among the edits would replace everything the other person did.
  replacesTree: boolean;
}

// A file that was read but replaces nothing until the user says so.
export interface ImportPreview {
  fileName: string;
  tree: Tree;
  skipped: Record<string, number>;
}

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
  saveError: Error | null;
  // Set while saveState is "conflict".
  conflict: Conflict | null;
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
  // Returns the address to keep in the tree. Rejects with a message for the user.
  uploadFile: (kind: UploadKind, file: File) => Promise<string>;
  // Both show at once and then save. They throw a TreeError, changing
  // nothing, when the edit isn't possible.
  savePerson: (edit: PersonEdit) => Promise<void>;
  deletePerson: (personId: string) => Promise<void>;
  importPreview: ImportPreview | null;
  readGedcomFile: (file: File) => Promise<void>;
  // Replaces the whole tree by the previewed one.
  applyImport: () => Promise<void>;
  cancelImport: () => void;
  // All three reject with a message for the user.
  listSnapshots: () => Promise<Snapshot[]>;
  restoreSnapshot: (snapshotId: number) => Promise<void>;
  deleteSnapshots: () => Promise<void>;
  retrySaving: () => Promise<void>;
  // "keepMine" leaves out the edits listed as dropped.
  resolveConflict: (choice: "keepMine" | "discardMine") => Promise<void>;
  clearError: () => void;
}

interface Edit {
  label: string;
  apply: (tree: Tree) => Tree;
  replacesTree?: boolean;
}

function applyEdit({ apply }: Edit, tree: Tree): Tree {
  const edited = apply(tree);
  checkTree(edited);
  return edited;
}

const signedOut = {
  people: [],
  families: [],
  revision: 0,
  hasLoaded: false,
  isLoading: false,
  importPreview: null,
  loadError: null,
  saveState: "saved" as const,
  saveError: null,
  conflict: null,
  unsavedEdits: [],
  error: null,
  needsLogin: false,
};

// Vercel refuses requests above 4.5 MB.
const MAX_TREE_BYTES = 4_300_000;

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
    if (newerTree) showConflict(newerTree.tree);
  }

  function showConflict(tree: Tree) {
    const { fitting, dropped } = rebase(tree);
    set({
      saveState: "conflict",
      conflict: {
        fitting: fitting.map((edit) => edit.label),
        dropped,
        replacesTree: fitting.some((edit) => edit.replacesTree),
      },
    });
  }

  // Repeats the unsaved edits on a newer tree, leaving out those that no
  // longer fit.
  function rebase(tree: Tree) {
    const fitting: Edit[] = [];
    const dropped: Conflict["dropped"] = [];
    for (const edit of unsaved) {
      try {
        tree = applyEdit(edit, tree);
        fitting.push(edit);
      } catch (err) {
        dropped.push({ label: edit.label, reason: toError(err).message });
      }
    }
    return { tree, fitting, dropped };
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
      set({
        ...tree,
        revision,
        hasLoaded: true,
        isLoading: false,
        needsLogin: false,
        saveState: "saved",
        saveError: null,
        conflict: null,
      });
    } catch (err) {
      if (err instanceof NotSignedInError) set({ isLoading: false, needsLogin: true });
      else set({ isLoading: false, needsLogin: false, loadError: toError(err) });
    }
  }

  function edit(added: Edit): Promise<void> {
    const { people, families } = get();
    set(applyEdit(added, { people, families }));
    setUnsaved([...unsaved, added]);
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
        const replacesTree = sent.edits.some((edit) => edit.replacesTree);
        const result = await repository.save(sent.tree, revision, replacesTree);
        unanswered = [];

        if (result.status === "saved") {
          confirm(sent.edits, result.revision);
          continue;
        }
        const { current } = result;
        const lost = earlier.find((attempt) => isSameTree(attempt.tree, current.tree));
        if (!lost) {
          newerTree = current;
          showConflict(current.tree);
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

  // Before the whole tree is replaced: an edit not saved yet would be missing
  // in the state that is kept.
  async function finishSaving() {
    await save();
    if (get().saveState !== "saved") {
      throw new Error("Deine letzten Änderungen sind noch nicht gespeichert. Der Stammbaum bleibt deshalb, wie er ist.");
    }
  }

  async function orLogin<T>(answer: Promise<T>): Promise<T> {
    try {
      return await answer;
    } catch (err) {
      if (err instanceof NotSignedInError) get().requireLogin();
      throw err;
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
      await (get().hasLoaded && unsaved.length > 0 ? save() : get().loadTree());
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

    changePassword: (currentPassword, newPassword) => orLogin(changePassword(currentPassword, newPassword)),

    uploadFile: async (kind, file) => orLogin(fileStore.save(await prepareUpload(kind, file))),

    savePerson: (personEdit) => {
      const before = get().people.find((p) => p.id === personEdit.id);
      const name = nameOf({ firstName: "", lastName: "", ...before, ...personEdit.fields });
      const label = `${name} ${before ? "geändert" : "angelegt"}`;
      return edit({ label, apply: (tree) => savePerson(tree, personEdit) });
    },

    deletePerson: (personId) => {
      const person = get().people.find((p) => p.id === personId);
      const label = `${person ? nameOf(person) : "Person"} gelöscht`;
      return edit({ label, apply: (tree) => deletePerson(tree, personId) });
    },

    // ponytail: a GEDCOM import replaces the whole tree rather than merging
    // it into the current one — the file represents a complete, independent
    // family tree, and there's no reliable way to match its ids against ours.
    applyImport: async () => {
      const preview = get().importPreview;
      if (!preview) return;
      set({ importPreview: null });
      try {
        await finishSaving();
      } catch (err) {
        set({ error: toError(err) });
        return;
      }
      await edit({
        label: "Ganzen Stammbaum durch einen Import ersetzt",
        apply: () => preview.tree,
        replacesTree: true,
      });
    },

    cancelImport: () => set({ importPreview: null }),

    listSnapshots: () => orLogin(repository.listSnapshots()),

    deleteSnapshots: () => orLogin(repository.deleteSnapshots()),

    restoreSnapshot: async (snapshotId) => {
      await finishSaving();
      const { status, current } = await orLogin(repository.restore(snapshotId, get().revision));
      set({ ...current.tree, revision: current.revision });
      if (status === "conflict") {
        // Possibly the own restoring, when its answer got lost.
        throw new Error("Es gibt inzwischen einen neueren Stand. Er ist jetzt geladen, sieh ihn dir erst an.");
      }
    },

    readGedcomFile: async (file) => {
      set({ isLoading: true, error: null });
      try {
        const { skipped, ...tree } = parseGedcom(decodeGedcom(await readBytes(file)));
        checkTree(tree);
        if (new Blob([JSON.stringify(tree)]).size > MAX_TREE_BYTES) {
          throw new Error("Der Stammbaum in dieser Datei ist zu groß, um ihn zu speichern.");
        }
        // Meanwhile someone may have signed out.
        if (get().hasLoaded) set({ importPreview: { fileName: file.name, tree, skipped } });
      } catch (err) {
        set({ error: toError(err) });
      }
      set({ isLoading: false });
    },

    retrySaving: save,

    resolveConflict: async (choice) => {
      if (!newerTree) return;
      const { revision } = newerTree;
      const { tree, fitting } = choice === "keepMine" ? rebase(newerTree.tree) : { tree: newerTree.tree, fitting: [] };
      newerTree = undefined;
      setUnsaved(fitting);
      set({ ...tree, revision, conflict: null });
      await save();
    },

    clearError: () => set({ error: null }),
  };
});
