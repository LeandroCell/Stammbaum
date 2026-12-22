import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { X } from "lucide-react";
import { useFamilyData } from "./data/useFamilyData";
import { account, isDemo } from "./data/repository";
import { useTreeStore, type ViewMode } from "./state/useTreeStore";
import { TreeCanvas } from "./components/TreeCanvas/TreeCanvas";
import type { ConnectorStyle } from "./components/TreeCanvas/familyConnectors";
import { PersonInfoPanel } from "./components/PersonInfoPanel/PersonInfoPanel";
import { SHEET_HALF } from "./components/PersonInfoPanel/useSheet";
import { Toolbar } from "./components/Toolbar/Toolbar";
import { LoginScreen } from "./components/LoginScreen/LoginScreen";
import { PasswordDialog } from "./components/PasswordDialog/PasswordDialog";
import { ConflictDialog } from "./components/ConflictDialog/ConflictDialog";
import { SaveStatus } from "./components/SaveStatus/SaveStatus";
import { PeopleDialog } from "./components/PeopleDialog/PeopleDialog";
import { EmptyTree } from "./components/EmptyTree/EmptyTree";
import { ImportDialog } from "./components/ImportDialog/ImportDialog";
import { SnapshotsDialog } from "./components/SnapshotsDialog/SnapshotsDialog";
import { PersonForm } from "./components/PersonForm/PersonForm";
import {
  emptyPersonFormValues,
  personToFormValues,
  toPersonEdit,
  type PersonFormValues,
} from "./components/PersonForm/personFormValues";
import { classicLayout } from "./layout/classicLayout";
import { radialLayout } from "./layout/radialLayout";
import type { LayoutFn } from "./layout/layout.types";
import { exportGedcom } from "./data/gedcomExport";
import { newId } from "./domain/editTree";
import { relativesOf } from "./domain/relatives";
import { pickDefaultCenter } from "./data/familyGraph";
import { useIsPhone } from "./theme/useIsPhone";

// Including its distance to the edge and the handle for hiding it.
const PANEL_WIDTH = 396;

const LAYOUTS: Record<ViewMode, LayoutFn> = {
  classic: classicLayout,
  radial: radialLayout,
};

// Elbow (right-angled parent/child stems) matches the generation-stacked
// classic layout; the radial fan connects each parent directly to the
// child instead, without a line between the parents themselves.
const EDGE_STYLES: Record<ViewMode, ConnectorStyle> = {
  classic: "elbow",
  radial: "direct",
};

// The values from when the form opened show later what was really changed.
interface FormState {
  mode: "create" | "edit";
  personId: string;
  initialValues: PersonFormValues;
}

// Back to where the panel was opened from, or to the tree if that card is gone.
function focusCard(personId: string | null) {
  requestAnimationFrame(() => {
    const card = [...document.querySelectorAll<HTMLElement>("[data-person-id]")].find(
      (element) => element.dataset.personId === personId
    );
    (card ?? document.querySelector<HTMLElement>("[data-tree]"))?.focus({ preventScroll: true });
  });
}

function App() {
  const people = useFamilyData((s) => s.people);
  const families = useFamilyData((s) => s.families);
  const needsLogin = useFamilyData((s) => s.needsLogin);
  const requireLogin = useFamilyData((s) => s.requireLogin);
  const changePassword = useFamilyData((s) => s.changePassword);
  const loadError = useFamilyData((s) => s.loadError);
  const hasLoaded = useFamilyData((s) => s.hasLoaded);
  const loadTree = useFamilyData((s) => s.loadTree);
  const login = useFamilyData((s) => s.login);
  const logout = useFamilyData((s) => s.logout);
  const uploadFile = useFamilyData((s) => s.uploadFile);
  const savePerson = useFamilyData((s) => s.savePerson);
  const deletePerson = useFamilyData((s) => s.deletePerson);
  const saveState = useFamilyData((s) => s.saveState);
  const saveError = useFamilyData((s) => s.saveError);
  const conflict = useFamilyData((s) => s.conflict);
  const unsavedEdits = useFamilyData((s) => s.unsavedEdits);
  const retrySaving = useFamilyData((s) => s.retrySaving);
  const resolveConflict = useFamilyData((s) => s.resolveConflict);
  const readGedcomFile = useFamilyData((s) => s.readGedcomFile);
  const importPreview = useFamilyData((s) => s.importPreview);
  const applyImport = useFamilyData((s) => s.applyImport);
  const cancelImport = useFamilyData((s) => s.cancelImport);
  const listSnapshots = useFamilyData((s) => s.listSnapshots);
  const restoreSnapshot = useFamilyData((s) => s.restoreSnapshot);
  const deleteSnapshots = useFamilyData((s) => s.deleteSnapshots);
  const clearError = useFamilyData((s) => s.clearError);
  const isImporting = useFamilyData((s) => s.isLoading);
  const error = useFamilyData((s) => s.error);

  const isPhone = useIsPhone();
  const chosenCenterId = useTreeStore((s) => s.centerPersonId);
  const selectedPersonId = useTreeStore((s) => s.selectedPersonId);
  const activeView = useTreeStore((s) => s.activeView);
  const selectPerson = useTreeStore((s) => s.selectPerson);
  const setCenterPerson = useTreeStore((s) => s.setCenterPerson);
  const setActiveView = useTreeStore((s) => s.setActiveView);
  const isPanelCollapsed = useTreeStore((s) => s.isPanelCollapsed);
  const togglePanelCollapsed = useTreeStore((s) => s.togglePanelCollapsed);
  const showSiblings = useTreeStore((s) => s.showSiblings);
  const toggleShowSiblings = useTreeStore((s) => s.toggleShowSiblings);

  // Nobody is chosen before the first click, and a deleted person can't be.
  const centerPersonId = useMemo(
    () => (people.some((p) => p.id === chosenCenterId) ? chosenCenterId : (pickDefaultCenter(people, families) ?? "")),
    [people, families, chosenCenterId]
  );

  const [formState, setFormState] = useState<FormState | null>(null);
  // What the form holds right now, so it survives signing in again.
  const formDraft = useRef<PersonFormValues | null>(null);
  const keepFormDraft = useCallback((values: PersonFormValues) => {
    formDraft.current = values;
  }, []);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  // Counts the jumps, so that one to the person already selected counts too.
  const [jumps, setJumps] = useState(0);
  const [isListOpen, setIsListOpen] = useState(false);
  const [areSnapshotsOpen, setAreSnapshotsOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadTree();
  }, [loadTree]);

  useEffect(() => account?.onSignedOutInOtherTab(requireLogin), [requireLogin]);

  useEffect(() => {
    if (!needsLogin) return;
    setIsChangingPassword(false);
    setIsListOpen(false);
    setAreSnapshotsOpen(false);
  }, [needsLogin]);

  const hasUnsavedEdits = unsavedEdits.length > 0;
  useEffect(() => {
    if (!hasUnsavedEdits) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasUnsavedEdits]);

  const selectedPerson = people.find((p) => p.id === selectedPersonId) ?? null;
  const relatives = useMemo(() => relativesOf({ people, families }, selectedPersonId ?? ""), [people, families, selectedPersonId]);

  function closePanel() {
    selectPerson(null);
    focusCard(selectedPersonId);
  }

  // On the document, because nothing has the focus after a click on plain
  // text. Dialogs and the menu keep their own Escape key to themselves.
  useEffect(() => {
    if (!selectedPerson) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !document.querySelector("dialog[open]")) closePanel();
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  });

  if (needsLogin) {
    return <LoginScreen onLogin={login} />;
  }

  if (loadError) {
    return (
      <div role="alert" className="flex h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-[1.0625rem] font-semibold">Der Stammbaum konnte nicht geladen werden.</p>
        <p className="text-ink-2">{loadError.message}</p>
        <button
          type="button"
          onClick={() => loadTree()}
          className="btn btn-primary"
        >
          Erneut versuchen
        </button>
      </div>
    );
  }

  if (!hasLoaded) {
    return (
      <p role="status" className="flex h-dvh items-center justify-center text-ink-2">
        Stammbaum wird geladen …
      </p>
    );
  }

  function handleGedcomExport() {
    const text = exportGedcom(people, families);
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `stammbaum-${new Date().toISOString().slice(0, 10)}.ged`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  function handleGedcomFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) void readGedcomFile(file);
  }

  function handleImport() {
    selectPerson(null);
    // Nobody from the old tree is left, so the default is chosen anew.
    setCenterPerson("");
    void applyImport();
  }

  function openForm(personId?: string) {
    const person = people.find((p) => p.id === personId);
    formDraft.current = null;
    setFormState({
      mode: person ? "edit" : "create",
      personId: person?.id ?? newId("person"),
      initialValues: person ? personToFormValues(person, { people, families }) : emptyPersonFormValues(),
    });
  }

  function handleFormSubmit(values: PersonFormValues) {
    const { mode, personId, initialValues } = formState!;
    void savePerson({ ...toPersonEdit(personId, initialValues, values), isNew: mode === "create" });
    setFormState(null);
  }

  function handleLogout() {
    const question = "Deine letzten Änderungen sind noch nicht gespeichert und gehen verloren. Trotzdem abmelden?";
    if (hasUnsavedEdits && !window.confirm(question)) return;
    setFormState(null);
    void logout();
  }

  function handleDiscard() {
    if (window.confirm("Deine letzten Änderungen verwerfen und den gespeicherten Stand laden?")) void loadTree();
  }

  // Stays in the tree on the screen if the person is in it.
  function showPerson(personId: string) {
    const { nodes } = LAYOUTS[activeView](people, families, centerPersonId, { showSiblings });
    if (!nodes.some((node) => node.personId === personId)) setCenterPerson(personId);
    selectPerson(personId);
    setJumps((count) => count + 1);
  }

  function handleDelete(personId: string) {
    const fallbackPerson = people.find((p) => p.id !== personId);
    void deletePerson(personId);
    closePanel();
    if (centerPersonId === personId) {
      setCenterPerson(fallbackPerson ? fallbackPerson.id : "");
    }
  }

  const isPanelOpen = selectedPerson !== null && (isPhone || !isPanelCollapsed);
  const coveredByPanel = !isPanelOpen ? 0 : isPhone ? SHEET_HALF * window.innerHeight : PANEL_WIDTH;

  return (
    <div className="group relative h-dvh w-screen overflow-clip">
      <Toolbar
        isPhone={isPhone}
        activeView={activeView}
        onChangeView={setActiveView}
        showSiblings={showSiblings}
        onToggleSiblings={toggleShowSiblings}
        onAddPerson={() => openForm()}
        onShowPeople={() => setIsListOpen(true)}
        isImporting={isImporting}
        onImport={() => fileInputRef.current?.click()}
        onExport={handleGedcomExport}
        onShowSnapshots={() => setAreSnapshotsOpen(true)}
        account={account && { onChangePassword: () => setIsChangingPassword(true), onLogout: handleLogout }}
      />
      <input ref={fileInputRef} type="file" accept=".ged,.gedcom" onChange={handleGedcomFileChange} className="hidden" />

      <PersonInfoPanel
        person={selectedPerson}
        relatives={relatives}
        onSelectPerson={showPerson}
        isPhone={isPhone}
        onClose={closePanel}
        onCenter={(personId) => {
          setCenterPerson(personId);
          closePanel();
        }}
        onEdit={openForm}
        onDelete={handleDelete}
        isCollapsed={isPanelCollapsed}
        onToggleCollapsed={togglePanelCollapsed}
      />

      {people.length === 0 ? (
        <EmptyTree onAddPerson={() => openForm()} onImport={() => fileInputRef.current?.click()} isImporting={isImporting} />
      ) : (
        <TreeCanvas
          people={people}
          families={families}
          centerPersonId={centerPersonId}
          layoutFn={LAYOUTS[activeView]}
          selectedPersonId={selectedPersonId}
          onSelectPerson={selectPerson}
          showSiblings={showSiblings}
          edgeStyle={EDGE_STYLES[activeView]}
          isPhone={isPhone}
          coveredByPanel={coveredByPanel}
          jumps={jumps}
        />
      )}

      {/* Beside the panel and the zoom buttons. On a phone below the bar, or at
          the bottom once the sheet reaches up there. */}
      <div className="pointer-events-none fixed inset-x-3 top-[72px] z-20 flex flex-col items-center gap-2 group-has-data-[sheet=full]:top-auto group-has-data-[sheet=full]:bottom-3 md:top-auto md:right-20 md:bottom-4 md:left-[396px] xl:right-[396px]">
        {isDemo && <p className="notice py-1 text-[0.8125rem] text-ink-2 shadow-none">Demo: Änderungen verschwinden beim Neuladen</p>}
        {error && (
          <div role="alert" className="notice">
            <span className="text-danger">{error.message}</span>
            <button type="button" onClick={clearError} className="btn btn-icon -my-2 -mr-3" aria-label="Fehlermeldung schließen">
              <X size={18} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        )}
        {!isDemo && <SaveStatus state={saveState} error={saveError} onRetry={retrySaving} onDiscard={handleDiscard} />}
      </div>

      {isListOpen && (
        <PeopleDialog
          people={people}
          onSelect={(personId) => {
            setIsListOpen(false);
            showPerson(personId);
          }}
          onCenter={(personId) => {
            setIsListOpen(false);
            setCenterPerson(personId);
            selectPerson(personId);
            setJumps((count) => count + 1);
          }}
          onClose={() => setIsListOpen(false)}
        />
      )}

      {areSnapshotsOpen && (
        <SnapshotsDialog
          currentCount={people.length}
          onLoad={listSnapshots}
          onRestore={restoreSnapshot}
          onDeleteAll={deleteSnapshots}
          onClose={() => setAreSnapshotsOpen(false)}
        />
      )}

      {isChangingPassword && (
        <PasswordDialog onSubmit={changePassword} onClose={() => setIsChangingPassword(false)} />
      )}

      {formState && (
        <PersonForm
          mode={formState.mode}
          people={people}
          excludePersonId={formState.personId}
          initialValues={formState.initialValues}
          draft={formDraft.current}
          onChange={keepFormDraft}
          onUpload={uploadFile}
          onSubmit={handleFormSubmit}
          onCancel={() => setFormState(null)}
        />
      )}

      {importPreview && (
        <ImportDialog
          preview={importPreview}
          currentCount={people.length}
          onImport={handleImport}
          onCancel={cancelImport}
        />
      )}

      {conflict && <ConflictDialog conflict={conflict} onResolve={resolveConflict} />}
    </div>
  );
}

export default App;
