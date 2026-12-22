import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import type { UploadKind } from "../../data/prepareUpload";
import { fileStore, isDemo } from "../../data/repository";
import type { Person } from "../../data/types";
import { isFileLink } from "../../domain/links";
import { Plus, X } from "lucide-react";
import { Modal } from "../Modal/Modal";
import { PersonPicker } from "../PersonPicker/PersonPicker";
import { FileField, type UploadState } from "./FileField";
import type { PersonFormValues } from "./personFormValues";

// ponytail: local-only ids for still-unsaved list rows — mirrors the
// scheme useFamilyData's generateId uses for real records.
function generateLocalId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

interface PersonFormProps {
  mode: "create" | "edit";
  people: Person[];
  initialValues: PersonFormValues;
  // What was typed before the form had to be opened again.
  draft?: PersonFormValues | null;
  excludePersonId?: string;
  // Resolves to the address of the stored file, rejects with a message for
  // the user.
  onUpload: (kind: UploadKind, file: File) => Promise<string>;
  // Throws with a message for the user when the values aren't possible.
  onSubmit: (values: PersonFormValues) => void;
  onChange?: (values: PersonFormValues) => void;
  onCancel: () => void;
}

interface ListEditorProps<T extends { id: string }> {
  legend: string;
  items: T[];
  onChange: (items: T[]) => void;
  createItem: () => T;
  renderFields: (item: T, update: (patch: Partial<T>) => void) => ReactNode;
  addLabel: string;
  emptyLabel: string;
}

// Shared add/remove list editor for the photos/sources/documents sections
// below — the three differ only in which fields each row has.
function ListEditor<T extends { id: string }>({
  legend,
  items,
  onChange,
  createItem,
  renderFields,
  addLabel,
  emptyLabel,
}: ListEditorProps<T>) {
  return (
    <div className="sm:col-span-2">
      <div className="flex flex-wrap items-center justify-between">
        <h3 className="font-medium">{legend}</h3>
        <button
          type="button"
          onClick={() => onChange([...items, createItem()])}
          className="btn px-3"
        >
          <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
          {addLabel}
        </button>
      </div>
      {items.length === 0 && <p className="text-[0.875rem] text-ink-2">{emptyLabel}</p>}
      <div className="space-y-2">
        {items.map((item, index) => (
          <div key={item.id} data-row={item.id} className="flex items-start gap-1 rounded-2xl bg-fill p-3 pr-1">
            <div className="grid min-w-0 flex-1 grid-cols-1 gap-3 sm:grid-cols-2">
              {renderFields(item, (patch) => {
                const next = [...items];
                next[index] = { ...item, ...patch };
                onChange(next);
              })}
            </div>
            <button
              type="button"
              onClick={() => onChange(items.filter((_, i) => i !== index))}
              aria-label={`${legend}-Eintrag entfernen`}
              className="btn btn-icon"
            >
              <X size={18} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

interface PeopleFieldsProps {
  label: string;
  clearLabel: string;
  people: Person[];
  ids: string[];
  onChange: (ids: string[]) => void;
}

// One more picker than people chosen, for adding the next.
function PeopleFields({ label, clearLabel, people, ids, onChange }: PeopleFieldsProps) {
  function choose(index: number, chosenId: string) {
    const others = ids.filter((id, i) => i !== index && id !== chosenId);
    onChange(chosenId ? [...others.slice(0, index), chosenId, ...others.slice(index)] : others);
  }

  return [...ids, ""].map((personId, index) => (
    <div key={`${index}-${personId}`} className="sm:col-span-2">
      <PersonPicker
        label={index === 0 ? label : `${label} ${index + 1}`}
        people={people}
        value={personId}
        onChange={(id) => choose(index, id)}
        clearLabel={clearLabel}
      />
    </div>
  ));
}

export function PersonForm({
  mode,
  people,
  initialValues,
  draft,
  excludePersonId,
  onUpload,
  onSubmit,
  onChange,
  onCancel,
}: PersonFormProps) {
  const [values, setValues] = useState<PersonFormValues>(draft ?? initialValues);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => onChange?.(values), [onChange, values]);
  const selectablePeople = people.filter((p) => p.id !== excludePersonId);

  function update<K extends keyof PersonFormValues>(key: K, value: PersonFormValues[K]) {
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  // By the id of their row.
  const [uploads, setUploads] = useState<Record<string, UploadState>>({});
  const [announcement, setAnnouncement] = useState("");
  const isUploading = [...values.photos, ...values.documents].some(({ id }) => uploads[id] && !uploads[id].error);

  async function upload(kind: UploadKind, id: string, file: File) {
    const setUpload = (state: UploadState) => setUploads((prev) => ({ ...prev, [id]: state }));
    setUpload({});
    setAnnouncement("");
    try {
      const url = await onUpload(kind, file);
      // These fields go away now. Someone typing elsewhere keeps the focus.
      const row = document.querySelector(`[data-row="${id}"]`);
      if (row?.querySelector("[data-until-upload]:focus-within")) {
        row.querySelector<HTMLElement>("[data-after-upload]")?.focus();
      }
      // Meanwhile anything in the form may have changed, even this row.
      setValues((prev) =>
        kind === "photo"
          ? { ...prev, photos: prev.photos.map((photo) => (photo.id === id ? { ...photo, url } : photo)) }
          : {
              ...prev,
              documents: prev.documents.map((doc) =>
                doc.id === id ? { ...doc, url, title: doc.title || file.name.replace(/\.pdf$/i, ""), type: doc.type || "PDF" } : doc
              ),
            }
      );
      setUpload(undefined);
      setAnnouncement("Hochladen abgeschlossen.");
    } catch (err) {
      setUpload({ error: (err as Error).message });
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    try {
      onSubmit(values);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  // Escape and the back gesture happen by accident, unlike "Abbrechen".
  function handleDismiss() {
    const isUnchanged = JSON.stringify(values) === JSON.stringify(initialValues);
    if (isUnchanged || window.confirm("Deine Eingaben verwerfen?")) onCancel();
  }

  // One name is enough, and someone imported without any can be saved too.
  const needsName = mode === "create" || Boolean(initialValues.firstName || initialValues.lastName);

  return (
    <Modal
      aria-labelledby="person-form-title"
      onDismiss={handleDismiss}
      className="rise h-dvh max-h-none w-screen max-w-none bg-card sm:h-auto sm:max-h-[90dvh] sm:w-full sm:max-w-xl sm:rounded-[22px]"
    >
      <form onSubmit={handleSubmit} className="flex h-full max-h-[inherit] flex-col">
        <h2
          id="person-form-title"
          className="px-5 pt-5 pb-3 text-[1.375rem] font-semibold sm:px-6"
        >
          {mode === "create" ? "Neue Person" : "Person bearbeiten"}
        </h2>

        <div className="grid min-h-0 flex-1 grid-cols-1 content-start gap-4 overflow-y-auto overscroll-contain px-5 pb-6 sm:grid-cols-2 sm:px-6">
          <label className="label">
            Vorname
            <input
              required={needsName && !values.lastName.trim()}
              value={values.firstName}
              onChange={(e) => update("firstName", e.target.value)}
              className="field"
            />
          </label>
          <label className="label">
            Nachname
            <input
              required={needsName && !values.firstName.trim()}
              value={values.lastName}
              onChange={(e) => update("lastName", e.target.value)}
              className="field"
            />
          </label>
          <label className="label sm:col-span-2">
            Geburtsname
            <input
              value={values.birthName}
              onChange={(e) => update("birthName", e.target.value)}
              className="field"
            />
          </label>
          <label className="label sm:col-span-2">
            Geschlecht
            <select
              value={values.gender}
              onChange={(e) => update("gender", e.target.value as PersonFormValues["gender"])}
              className="field"
            >
              <option value="">Unbekannt</option>
              <option value="male">Männlich</option>
              <option value="female">Weiblich</option>
              <option value="other">Divers</option>
            </select>
          </label>
          <label className="label">
            Geburtsdatum
            <input
              type={dateInputType(initialValues.birthDate)}
              value={values.birthDate}
              onChange={(e) => update("birthDate", e.target.value)}
              className="field"
            />
          </label>
          <label className="label">
            Geburtsort
            <input
              value={values.birthPlace}
              onChange={(e) => update("birthPlace", e.target.value)}
              className="field"
            />
          </label>
          <label className="label">
            Sterbedatum
            <input
              type={dateInputType(initialValues.deathDate)}
              value={values.deathDate}
              onChange={(e) => update("deathDate", e.target.value)}
              className="field"
            />
          </label>
          <label className="label">
            Sterbeort
            <input
              value={values.deathPlace}
              onChange={(e) => update("deathPlace", e.target.value)}
              className="field"
            />
          </label>
          <label className="label sm:col-span-2">
            Biografie
            <textarea
              value={values.biography}
              onChange={(e) => update("biography", e.target.value)}
              rows={3}
              className="field"
            />
          </label>

          <ListEditor
            legend="Bilder"
            items={values.photos}
            onChange={(photos) => update("photos", photos)}
            createItem={() => ({ id: generateLocalId("photo"), url: "", caption: "" })}
            addLabel="Bild hinzufügen"
            emptyLabel="Keine Bilder hinterlegt."
            renderFields={(photo, updatePhoto) => (
              <>
                {!isFileLink(photo.url) && (
                  <>
                    <FileField
                      label="Foto hochladen"
                      accept="image/*"
                      state={uploads[photo.id]}
                      onPick={(file) => void upload("photo", photo.id, file)}
                    />
                    {/* The demo may load nothing from other sites. */}
                    {!isDemo && (
                      <label data-until-upload className="label">
                        oder Bild-Link*
                        <input
                          required
                          value={photo.url}
                          onChange={(e) => updatePhoto({ url: e.target.value })}
                          className="field"
                        />
                      </label>
                    )}
                  </>
                )}
                {photo.url && (
                  <img
                    src={fileStore.srcOf(photo.url, "thumb")}
                    alt=""
                    className="h-20 w-20 rounded-xl object-cover sm:col-span-2"
                  />
                )}
                <label className="label sm:col-span-2">
                  Bildunterschrift
                  <input
                    data-after-upload
                    value={photo.caption ?? ""}
                    onChange={(e) => updatePhoto({ caption: e.target.value })}
                    className="field"
                  />
                </label>
              </>
            )}
          />

          <ListEditor
            legend="Quellen"
            items={values.sources}
            onChange={(sources) => update("sources", sources)}
            createItem={() => ({ id: generateLocalId("src"), title: "", url: "", note: "" })}
            addLabel="Quelle hinzufügen"
            emptyLabel="Keine Quellen hinterlegt."
            renderFields={(source, updateSource) => (
              <>
                <label className="label">
                  Titel*
                  <input
                    required
                    value={source.title}
                    onChange={(e) => updateSource({ title: e.target.value })}
                    className="field"
                  />
                </label>
                <label className="label">
                  Link
                  <input
                    value={source.url ?? ""}
                    onChange={(e) => updateSource({ url: e.target.value })}
                    className="field"
                  />
                </label>
                <label className="label sm:col-span-2">
                  Notiz
                  <input
                    value={source.note ?? ""}
                    onChange={(e) => updateSource({ note: e.target.value })}
                    className="field"
                  />
                </label>
              </>
            )}
          />

          <ListEditor
            legend="Dokumente"
            items={values.documents}
            onChange={(documents) => update("documents", documents)}
            createItem={() => ({ id: generateLocalId("doc"), title: "", url: "", type: "" })}
            addLabel="Dokument hinzufügen"
            emptyLabel="Keine Dokumente hinterlegt."
            renderFields={(doc, updateDoc) => (
              <>
                <label className="label">
                  Titel*
                  <input
                    data-after-upload
                    required
                    value={doc.title}
                    onChange={(e) => updateDoc({ title: e.target.value })}
                    className="field"
                  />
                </label>
                <label className="label">
                  Typ
                  <input
                    value={doc.type ?? ""}
                    onChange={(e) => updateDoc({ type: e.target.value })}
                    className="field"
                  />
                </label>
                {isFileLink(doc.url) ? (
                  <p className="text-[0.875rem] text-ink-2 sm:col-span-2">PDF ist hochgeladen</p>
                ) : (
                  <>
                    <FileField
                      label="PDF hochladen"
                      accept="application/pdf,.pdf"
                      hint="Höchstens 4 MB"
                      state={uploads[doc.id]}
                      onPick={(file) => void upload("document", doc.id, file)}
                    />
                    <label data-until-upload className="label">
                      oder Link*
                      <input
                        required
                        value={doc.url}
                        onChange={(e) => updateDoc({ url: e.target.value })}
                        className="field"
                      />
                    </label>
                  </>
                )}
              </>
            )}
          />

          <PersonPicker
            label="Vater"
            people={selectablePeople}
            value={values.fatherId}
            onChange={(id) => update("fatherId", id)}
            clearLabel="— keiner —"
          />
          <PersonPicker
            label="Mutter"
            people={selectablePeople}
            value={values.motherId}
            onChange={(id) => update("motherId", id)}
            clearLabel="— keine —"
          />
          <PeopleFields
            label="Partner"
            clearLabel="— keiner —"
            people={selectablePeople}
            ids={values.partnerIds}
            onChange={(ids) => update("partnerIds", ids)}
          />
          <PeopleFields
            label="Kind"
            clearLabel="— keines —"
            people={selectablePeople}
            ids={values.childIds}
            onChange={(ids) => update("childIds", ids)}
          />
        </div>

        <p role="status" className="sr-only">
          {announcement}
        </p>
        {error && (
          <p role="alert" className="border-t border-fill px-5 pt-3 text-danger sm:px-6">
            {error}
          </p>
        )}

        <div className={`flex flex-wrap gap-2 px-5 pt-3 pb-3 sm:justify-end sm:px-6 sm:pb-5 ${
            error ? "" : "border-t border-fill"
          }`}>
          <button
            type="button"
            onClick={onCancel}
            className="btn btn-quiet flex-auto sm:flex-none"
          >
            Abbrechen
          </button>
          <button
            type="submit"
            disabled={isUploading}
            className="btn btn-primary flex-auto sm:flex-none"
          >
            Speichern
          </button>
        </div>
      </form>
    </Modal>
  );
}

// The browser's date field would show "1890" or "um 1890" as empty.
function dateInputType(date: string): "date" | "text" {
  return date === "" || /^\d{4}-\d{2}-\d{2}$/.test(date) ? "date" : "text";
}
