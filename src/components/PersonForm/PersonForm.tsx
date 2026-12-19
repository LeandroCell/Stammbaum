import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import type { Person } from "../../data/types";
import { Plus, X } from "lucide-react";
import { Modal } from "../Modal/Modal";
import { PersonPicker } from "../PersonPicker/PersonPicker";
import type { PersonFormValues } from "./personFormValues";

// ponytail: local-only ids for still-unsaved list rows — mirrors the
// scheme useFamilyData's generateId uses for real records.
function generateLocalId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

// Embeds the uploaded file directly as a data: URL — same approach the
// sample data's example photo already uses — since this prototype has no
// backend file storage; `url` just becomes a (large) self-contained string.
function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error ?? new Error("Datei konnte nicht gelesen werden."));
    reader.readAsDataURL(file);
  });
}

interface PersonFormProps {
  mode: "create" | "edit";
  people: Person[];
  initialValues: PersonFormValues;
  // What was typed before the form had to be opened again.
  draft?: PersonFormValues | null;
  excludePersonId?: string;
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
          <div key={item.id} className="flex items-start gap-1 rounded-2xl bg-fill p-3 pr-1">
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

export function PersonForm({
  mode,
  people,
  initialValues,
  draft,
  excludePersonId,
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

  function setPartner(index: number, partnerId: string) {
    const others = values.partnerIds.filter((id, i) => i !== index && id !== partnerId);
    update("partnerIds", partnerId ? [...others.slice(0, index), partnerId, ...others.slice(index)] : others);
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
                <label className="label">
                  Datei hochladen
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (!file) return;
                      updatePhoto({ url: await readFileAsDataUrl(file) });
                    }}
                    className="field text-[0.875rem]"
                  />
                </label>
                <label className="label">
                  oder Bild-URL*
                  <input
                    required
                    value={photo.url}
                    onChange={(e) => updatePhoto({ url: e.target.value })}
                    className="field"
                  />
                </label>
                <label className="label sm:col-span-2">
                  Bildunterschrift
                  <input
                    value={photo.caption ?? ""}
                    onChange={(e) => updatePhoto({ caption: e.target.value })}
                    className="field"
                  />
                </label>
                {photo.url && (
                  <img src={photo.url} alt="" className="h-16 w-16 rounded-xl object-cover sm:col-span-2" />
                )}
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
                <label className="label">
                  Datei hochladen
                  <input
                    type="file"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (!file) return;
                      updateDoc({ url: await readFileAsDataUrl(file), type: doc.type || file.type || undefined });
                    }}
                    className="field text-[0.875rem]"
                  />
                </label>
                <label className="label sm:col-span-2">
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
          {/* One more picker than partners, for adding the next. */}
          {[...values.partnerIds, ""].map((partnerId, index) => (
            <div key={`${index}-${partnerId}`} className="sm:col-span-2">
              <PersonPicker
                label={index === 0 ? "Partner" : `Partner ${index + 1}`}
                people={selectablePeople}
                value={partnerId}
                onChange={(id) => setPartner(index, id)}
                clearLabel="— keiner —"
              />
            </div>
          ))}
        </div>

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
