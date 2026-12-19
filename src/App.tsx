import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { useFamilyData } from "./data/useFamilyData";
import { onSignedOutInOtherTab } from "./data/account";
import { isDemo } from "./data/repository";
import { useTreeStore, type ViewMode } from "./state/useTreeStore";
import { TreeCanvas } from "./components/TreeCanvas/TreeCanvas";
import type { ConnectorStyle } from "./components/TreeCanvas/familyConnectors";
import { PersonInfoPanel } from "./components/PersonInfoPanel/PersonInfoPanel";
import { ViewMenu } from "./components/ViewMenu/ViewMenu";
import { LoginScreen } from "./components/LoginScreen/LoginScreen";
import { PasswordDialog } from "./components/PasswordDialog/PasswordDialog";
import { ConflictDialog } from "./components/ConflictDialog/ConflictDialog";
import { SaveStatus } from "./components/SaveStatus/SaveStatus";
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
import { pickDefaultCenter, pickYoungestPerson } from "./data/familyGraph";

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
  const savePerson = useFamilyData((s) => s.savePerson);
  const deletePerson = useFamilyData((s) => s.deletePerson);
  const saveState = useFamilyData((s) => s.saveState);
  const saveError = useFamilyData((s) => s.saveError);
  const conflict = useFamilyData((s) => s.conflict);
  const unsavedEdits = useFamilyData((s) => s.unsavedEdits);
  const retrySaving = useFamilyData((s) => s.retrySaving);
  const resolveConflict = useFamilyData((s) => s.resolveConflict);
  const importGedcomFile = useFamilyData((s) => s.importGedcomFile);
  const clearError = useFamilyData((s) => s.clearError);
  const isImporting = useFamilyData((s) => s.isLoading);
  const error = useFamilyData((s) => s.error);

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
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadTree();
  }, [loadTree]);

  useEffect(() => (isDemo ? undefined : onSignedOutInOtherTab(requireLogin)), [requireLogin]);

  useEffect(() => {
    if (needsLogin) setIsChangingPassword(false);
  }, [needsLogin]);

  const hasUnsavedEdits = unsavedEdits.length > 0;
  useEffect(() => {
    if (!hasUnsavedEdits) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasUnsavedEdits]);

  const selectedPerson = people.find((p) => p.id === selectedPersonId) ?? null;

  if (needsLogin) {
    return <LoginScreen onLogin={login} />;
  }

  if (loadError) {
    return (
      <div role="alert" className="flex h-screen flex-col items-center justify-center gap-4 bg-slate-100 p-6 text-center">
        <p className="text-slate-900">Der Stammbaum konnte nicht geladen werden.</p>
        <p className="text-sm text-slate-600">{loadError.message}</p>
        <button
          type="button"
          onClick={() => loadTree()}
          className="rounded-md bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-700"
        >
          Erneut versuchen
        </button>
      </div>
    );
  }

  if (!hasLoaded) {
    return (
      <p role="status" className="flex h-screen items-center justify-center bg-slate-100 text-slate-600">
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

  async function handleGedcomFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    await importGedcomFile(file);
    const imported = useFamilyData.getState();
    if (!imported.error && imported.people.length > 0) {
      selectPerson(null);
      setCenterPerson(pickDefaultCenter(imported.people, imported.families) ?? imported.people[0].id);
    }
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

  // Shows the whole tree, anchored on the youngest known person — their
  // ancestor chain plus siblings/partner is the most complete single view
  // the classic layout can produce.
  function handleShowWholeTree() {
    const youngest = pickYoungestPerson(people);
    if (!youngest) return;
    setActiveView("classic");
    setCenterPerson(youngest);
    selectPerson(null);
  }

  function handleDelete(personId: string) {
    const fallbackPerson = people.find((p) => p.id !== personId);
    void deletePerson(personId);
    selectPerson(null);
    if (centerPersonId === personId) {
      setCenterPerson(fallbackPerson ? fallbackPerson.id : "");
    }
  }

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-slate-100">
      <header className="absolute left-0 right-0 top-0 z-10 flex items-center justify-between bg-white/80 px-4 py-3 backdrop-blur">
        <h1 className="text-lg font-semibold text-slate-900">Stammbaum</h1>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openForm()}
            className="rounded-md bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-700"
          >
            + Neue Person
          </button>
          <button
            type="button"
            onClick={handleShowWholeTree}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Alle Personen
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isImporting}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {isImporting ? "Importiere…" : "GEDCOM importieren"}
          </button>
          <button
            type="button"
            onClick={handleGedcomExport}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            GEDCOM exportieren
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".ged,.gedcom"
            onChange={handleGedcomFileChange}
            className="hidden"
          />
          {activeView === "classic" && (
            <label className="flex items-center gap-1.5 text-sm text-slate-600">
              <input type="checkbox" checked={showSiblings} onChange={toggleShowSiblings} className="h-4 w-4" />
              Geschwister anzeigen
            </label>
          )}
          <ViewMenu activeView={activeView} onChangeView={setActiveView} />
          {!isDemo && (
            <>
              <button
                type="button"
                onClick={() => setIsChangingPassword(true)}
                className="rounded-md px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
              >
                Passwort ändern
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-md px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
              >
                Abmelden
              </button>
            </>
          )}
        </div>
      </header>

      {isDemo && (
        <div className="absolute left-1/2 top-16 z-10 -translate-x-1/2 rounded-md bg-amber-50 px-4 py-2 text-sm text-amber-700 shadow">
          Demo: Änderungen verschwinden beim Neuladen.
        </div>
      )}

      {error && (
        <div className="absolute left-1/2 top-16 z-10 flex -translate-x-1/2 items-center gap-3 rounded-md bg-red-50 px-4 py-2 text-sm text-red-700 shadow">
          <span>{error.message}</span>
          <button type="button" onClick={clearError} className="font-medium hover:underline" aria-label="Fehlermeldung schließen">
            ✕
          </button>
        </div>
      )}

      <TreeCanvas
        people={people}
        families={families}
        centerPersonId={centerPersonId}
        layoutFn={LAYOUTS[activeView]}
        selectedPersonId={selectedPersonId}
        onSelectPerson={selectPerson}
        showSiblings={showSiblings}
        edgeStyle={EDGE_STYLES[activeView]}
      />

      <PersonInfoPanel
        person={selectedPerson}
        onClose={() => selectPerson(null)}
        onCenter={(personId) => {
          setCenterPerson(personId);
          selectPerson(null);
        }}
        onEdit={openForm}
        onDelete={handleDelete}
        isCollapsed={isPanelCollapsed}
        onToggleCollapsed={togglePanelCollapsed}
      />

      {!isDemo && <SaveStatus state={saveState} error={saveError} onRetry={retrySaving} onDiscard={handleDiscard} />}

      {conflict && <ConflictDialog conflict={conflict} onResolve={resolveConflict} />}

      {isChangingPassword && (
        <PasswordDialog onSubmit={changePassword} onClose={() => setIsChangingPassword(false)} />
      )}

      {formState && (
        <PersonForm
          mode={formState.mode}
          people={people}
          excludePersonId={formState.personId}
          initialValues={formDraft.current ?? formState.initialValues}
          onChange={keepFormDraft}
          onSubmit={handleFormSubmit}
          onCancel={() => setFormState(null)}
        />
      )}
    </div>
  );
}

export default App;
