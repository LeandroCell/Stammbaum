import type { ComponentProps } from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi } from "vitest";
import { PersonForm } from "./PersonForm";
import { emptyPersonFormValues, personToFormValues, toPersonEdit } from "./personFormValues";
import { people, families } from "../../data/sampleData";

const noUpload = () => Promise.reject(new Error("not expected in this test"));

describe("PersonForm", () => {
  it("renders empty fields in create mode", () => {
    render(
      <PersonForm
        mode="create"
        people={people}
        initialValues={emptyPersonFormValues()}
        onUpload={noUpload}
        onSubmit={() => {}}
        onCancel={() => {}}
      />
    );
    expect(screen.getByRole("heading", { name: "Neue Person" })).toBeInTheDocument();
    expect(screen.getByLabelText(/Vorname/)).toHaveValue("");
  });

  it("pre-fills fields in edit mode from personToFormValues", () => {
    const me = people.find((p) => p.id === "me")!;
    render(
      <PersonForm
        mode="edit"
        people={people}
        initialValues={personToFormValues(me, { people, families })}
        excludePersonId="me"
        onUpload={noUpload}
        onSubmit={() => {}}
        onCancel={() => {}}
      />
    );
    expect(screen.getByLabelText(/Vorname/)).toHaveValue("Max");
    expect(screen.getByLabelText(/Nachname/)).toHaveValue("Berger");
  });

  it("is content with one name, and with none for someone who never had any", async () => {
    const props = { mode: "edit" as const, people, onCancel: () => {} };
    for (const names of [{ firstName: "Anna" }, {}]) {
      const onSubmit = vi.fn();
      const { unmount } = render(<PersonForm onUpload={noUpload} {...props} initialValues={{ ...emptyPersonFormValues(), ...names }} onSubmit={onSubmit} />);
      await userEvent.type(screen.getByLabelText("Geburtsort"), "Kiel");
      await userEvent.click(screen.getByText("Speichern"));
      expect(onSubmit).toHaveBeenCalledOnce();
      unmount();
    }
    const onSubmit = vi.fn();
    render(<PersonForm onUpload={noUpload} {...props} mode="create" initialValues={emptyPersonFormValues()} onSubmit={onSubmit} />);
    await userEvent.click(screen.getByText("Speichern"));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("shows a date that is no complete calendar date", () => {
    const values = { ...emptyPersonFormValues(), birthDate: "um 1890", deathDate: "1950-01-02" };
    render(<PersonForm onUpload={noUpload} mode="edit" people={people} initialValues={values} onSubmit={() => {}} onCancel={() => {}} />);
    expect(screen.getByLabelText("Geburtsdatum")).toHaveValue("um 1890");
    expect(screen.getByLabelText("Sterbedatum")).toHaveAttribute("type", "date");
  });

  it("excludes the person being edited from the father/mother/partner pickers", async () => {
    const me = people.find((p) => p.id === "me")!;
    render(
      <PersonForm
        mode="edit"
        people={people}
        initialValues={personToFormValues(me, { people, families })}
        excludePersonId="me"
        onUpload={noUpload}
        onSubmit={() => {}}
        onCancel={() => {}}
      />
    );
    await userEvent.click(screen.getByLabelText("Vater"));
    expect(screen.queryByText(/Max Berger/)).not.toBeInTheDocument();
  });

  it("calls onSubmit with the entered values", async () => {
    const onSubmit = vi.fn();
    render(
      <PersonForm
        mode="create"
        people={people}
        initialValues={emptyPersonFormValues()}
        onUpload={noUpload}
        onSubmit={onSubmit}
        onCancel={() => {}}
      />
    );
    await userEvent.type(screen.getByLabelText(/Vorname/), "Nina");
    await userEvent.type(screen.getByLabelText(/Nachname/), "Berger");
    await userEvent.click(screen.getByText("Speichern"));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ firstName: "Nina", lastName: "Berger" })
    );
  });

  it("allows adding and removing a photo", async () => {
    const onSubmit = vi.fn();
    render(
      <PersonForm
        mode="create"
        people={people}
        initialValues={emptyPersonFormValues()}
        onUpload={noUpload}
        onSubmit={onSubmit}
        onCancel={() => {}}
      />
    );
    expect(screen.getByText("Keine Bilder hinterlegt.")).toBeInTheDocument();

    await userEvent.click(screen.getByText("Bild hinzufügen"));
    expect(screen.queryByText("Keine Bilder hinterlegt.")).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/Bild-Link/), "https://example.com/photo.jpg");
    await userEvent.type(screen.getByLabelText(/Bildunterschrift/), "Urlaub 2020");

    await userEvent.type(screen.getByLabelText(/^Vorname/), "Nina");
    await userEvent.type(screen.getByLabelText(/^Nachname/), "Berger");
    await userEvent.click(screen.getByText("Speichern"));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        photos: [expect.objectContaining({ url: "https://example.com/photo.jpg", caption: "Urlaub 2020" })],
      })
    );

    await userEvent.click(screen.getByLabelText("Bilder-Eintrag entfernen"));
    expect(screen.getByText("Keine Bilder hinterlegt.")).toBeInTheDocument();
  });

  it("allows adding a source and a document", async () => {
    const onSubmit = vi.fn();
    render(
      <PersonForm
        mode="create"
        people={people}
        initialValues={emptyPersonFormValues()}
        onUpload={noUpload}
        onSubmit={onSubmit}
        onCancel={() => {}}
      />
    );

    await userEvent.click(screen.getByText("Quelle hinzufügen"));
    await userEvent.type(screen.getByLabelText("Titel*"), "Geburtsurkunde");

    await userEvent.click(screen.getByText("Dokument hinzufügen"));
    const docTitleInputs = screen.getAllByLabelText("Titel*");
    await userEvent.type(docTitleInputs[docTitleInputs.length - 1], "Pass");
    await userEvent.type(screen.getByLabelText(/Link\*/), "https://example.com/pass.pdf");

    await userEvent.type(screen.getByLabelText(/^Vorname/), "Nina");
    await userEvent.type(screen.getByLabelText(/^Nachname/), "Berger");
    await userEvent.click(screen.getByText("Speichern"));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        sources: [expect.objectContaining({ title: "Geburtsurkunde" })],
        documents: [expect.objectContaining({ title: "Pass", url: "https://example.com/pass.pdf" })],
      })
    );
  });

  describe("uploads", () => {
    const stored = "/api/files/3f2b8c1e-5a77-4c0e-9d55-0123456789ab";
    const photo = new File(["pixel"], "urlaub.png", { type: "image/png" });

    function renderForm(onUpload: ComponentProps<typeof PersonForm>["onUpload"]) {
      const onSubmit = vi.fn();
      const initialValues = { ...emptyPersonFormValues(), firstName: "Nina" };
      render(
        <PersonForm
          mode="create"
          people={people}
          initialValues={initialValues}
          onUpload={onUpload}
        onSubmit={onSubmit}
          onCancel={() => {}}
        />
      );
      return onSubmit;
    }

    it("keeps what is typed while a photo is on its way and waits for it before saving", async () => {
      let finish = (_url: string) => {};
      const onSubmit = renderForm(() => new Promise((resolve) => (finish = resolve)));
      await userEvent.click(screen.getByText("Bild hinzufügen"));
      await userEvent.upload(screen.getByLabelText("Foto hochladen"), photo);
      expect(screen.getByText("Wird hochgeladen …")).toBeInTheDocument();
      expect(screen.getByText("Speichern")).toBeDisabled();
      await userEvent.type(screen.getByLabelText("Bildunterschrift"), "Urlaub 2020");
      await userEvent.type(screen.getByLabelText("Nachname"), "Berger");

      await act(async () => finish(stored));
      expect(screen.queryByLabelText("Foto hochladen")).not.toBeInTheDocument();
      await userEvent.click(screen.getByText("Speichern"));
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          lastName: "Berger",
          photos: [expect.objectContaining({ url: stored, caption: "Urlaub 2020" })],
        })
      );
    });

    it("explains a failed upload and allows another try", async () => {
      const onUpload = vi.fn().mockRejectedValueOnce(new Error("Der Server ist nicht erreichbar.")).mockResolvedValue(stored);
      renderForm(onUpload);
      await userEvent.click(screen.getByText("Bild hinzufügen"));
      await userEvent.upload(screen.getByLabelText("Foto hochladen"), photo);
      expect(await screen.findByText("Der Server ist nicht erreichbar.")).toBeInTheDocument();
      expect(screen.getByText("Speichern")).toBeEnabled();
      await userEvent.upload(screen.getByLabelText("Foto hochladen"), photo);
      await waitFor(() => expect(screen.queryByLabelText("Foto hochladen")).not.toBeInTheDocument());
    });

    it("doesn't bring back a row removed during its upload", async () => {
      let finish = (_url: string) => {};
      const onSubmit = renderForm(() => new Promise((resolve) => (finish = resolve)));
      await userEvent.click(screen.getByText("Bild hinzufügen"));
      await userEvent.upload(screen.getByLabelText("Foto hochladen"), photo);
      await userEvent.click(screen.getByLabelText("Bilder-Eintrag entfernen"));
      await act(async () => finish(stored));
      await userEvent.click(screen.getByText("Speichern"));
      expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ photos: [] }));
    });

    it("keeps a title and a kind entered before the upload", async () => {
      const onSubmit = renderForm(async () => stored);
      await userEvent.click(screen.getByText("Dokument hinzufügen"));
      await userEvent.type(screen.getByLabelText("Titel*"), "Taufe");
      await userEvent.type(screen.getByLabelText("Typ"), "Kirchenbuchauszug");
      await userEvent.upload(screen.getByLabelText(/PDF hochladen/), new File(["%PDF-1.4"], "scan.pdf"));
      await screen.findByText("PDF ist hochgeladen");
      await userEvent.click(screen.getByText("Speichern"));
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ documents: [expect.objectContaining({ title: "Taufe", type: "Kirchenbuchauszug" })] })
      );
    });

    it.each(["Foto hochladen", "oder Bild-Link*", "Nachname"])(
      "announces the finished upload and never loses the focus: %s",
      async (label) => {
        let finish = (_url: string) => {};
        renderForm(() => new Promise((resolve) => (finish = resolve)));
        await userEvent.click(screen.getByText("Bild hinzufügen"));
        await userEvent.upload(screen.getByLabelText("Foto hochladen"), photo);
        const field = screen.getByLabelText(label);
        field.focus();
        await act(async () => finish(stored));
        expect(label === "Nachname" ? field : screen.getByLabelText("Bildunterschrift")).toHaveFocus();
        expect(screen.getAllByRole("status").some((region) => region.textContent === "Hochladen abgeschlossen.")).toBe(true);
      }
    );

    it("names a PDF after its file if nothing was entered", async () => {
      const onSubmit = renderForm(async () => stored);
      await userEvent.click(screen.getByText("Dokument hinzufügen"));
      const file = new File(["%PDF-1.4"], "Taufschein 1890.pdf", { type: "application/pdf" });
      await userEvent.upload(screen.getByLabelText(/PDF hochladen/), file);
      expect(await screen.findByDisplayValue("Taufschein 1890")).toBeInTheDocument();
      await userEvent.click(screen.getByText("Speichern"));
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ documents: [{ id: expect.any(String), title: "Taufschein 1890", url: stored, type: "PDF" }] })
      );
    });
  });

  it("pre-fills the photos/sources/documents lists in edit mode", () => {
    const photos = [{ id: "p", url: "https://example.com/1.jpg", caption: "Beispielbild" }];
    const me = { ...people.find((p) => p.id === "me")!, photos };
    render(
      <PersonForm
        mode="edit"
        people={people}
        initialValues={personToFormValues(me, { people, families })}
        excludePersonId="me"
        onUpload={noUpload}
        onSubmit={() => {}}
        onCancel={() => {}}
      />
    );
    expect(screen.getByDisplayValue("Beispielbild")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Geburtsurkunde Standesamt Frankfurt")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Einbürgerungsurkunde")).toBeInTheDocument();
  });

  it("calls onCancel when 'Abbrechen' is clicked", async () => {
    const onCancel = vi.fn();
    render(
      <PersonForm
        mode="create"
        people={people}
        initialValues={emptyPersonFormValues()}
        onUpload={noUpload}
        onSubmit={() => {}}
        onCancel={onCancel}
      />
    );
    await userEvent.click(screen.getByText("Abbrechen"));
    expect(onCancel).toHaveBeenCalled();
  });
});

describe("partners", () => {
  it("can be several, and each can be removed", async () => {
    const onSubmit = vi.fn();
    const me = people.find((p) => p.id === "me")!;
    const initialValues = personToFormValues(me, { people, families });
    render(
      <PersonForm onUpload={noUpload} mode="edit" people={people} initialValues={initialValues} onSubmit={onSubmit} onCancel={() => {}} />
    );
    await userEvent.type(screen.getByLabelText("Partner 2"), "Julia");
    await userEvent.click(screen.getByText(/Julia Berger/));
    expect(screen.getByLabelText("Partner 3")).toBeInTheDocument();
    await userEvent.click(screen.getByText("Speichern"));
    expect(onSubmit).toHaveBeenLastCalledWith(expect.objectContaining({ partnerIds: ["partner", "sibling1"] }));

    await userEvent.click(screen.getByLabelText("Partner"));
    await userEvent.click(screen.getByText("— keiner —", { selector: "button" }));
    await userEvent.click(screen.getByText("Speichern"));
    expect(onSubmit).toHaveBeenLastCalledWith(expect.objectContaining({ partnerIds: ["sibling1"] }));
  });
});

it("takes the children of a new person", async () => {
  const onSubmit = vi.fn();
  const initialValues = { ...emptyPersonFormValues(), firstName: "Anna" };
  render(
    <PersonForm onUpload={noUpload} mode="create" people={people} initialValues={initialValues} onSubmit={onSubmit} onCancel={() => {}} />
  );
  await userEvent.type(screen.getByLabelText("Kind"), "Julia");
  await userEvent.click(screen.getByText(/Julia Berger/));
  expect(screen.getByLabelText("Kind 2")).toHaveValue("");
  await userEvent.click(screen.getByText("Speichern"));
  expect(onSubmit).toHaveBeenLastCalledWith(expect.objectContaining({ childIds: ["sibling1"] }));
});

it("stays open and explains why the values aren't possible", async () => {
  const onSubmit = vi.fn(() => {
    throw new Error("Ein Nachkomme kann nicht zugleich Elternteil sein.");
  });
  const initialValues = { ...emptyPersonFormValues(), firstName: "Nina", lastName: "Berger" };
  render(
    <PersonForm onUpload={noUpload} mode="create" people={people} initialValues={initialValues} onSubmit={onSubmit} onCancel={() => {}} />
  );
  await userEvent.click(screen.getByText("Speichern"));
  expect(screen.getByRole("alert")).toHaveTextContent("Ein Nachkomme");
  expect(screen.getByLabelText(/Vorname/)).toHaveValue("Nina");
});

describe("toPersonEdit", () => {
  const me = people.find((p) => p.id === "me")!;
  const before = personToFormValues(me, { people, families });

  it("contains nothing when nothing was changed", () => {
    expect(toPersonEdit("me", before, structuredClone(before))).toEqual({
      id: "me",
      fields: {},
      lists: {},
      parents: undefined,
      addedPartnerIds: [],
      removedPartnerIds: [],
      addedChildIds: [],
      removedChildIds: [],
    });
  });

  it("contains only what was changed", () => {
    const after = { ...before, birthPlace: " ", deathPlace: " Kiel ", motherId: "", partnerIds: ["sibling1"], childIds: ["child1", "pgf"] };
    expect(toPersonEdit("me", before, after)).toEqual({
      id: "me",
      fields: { birthPlace: undefined, deathPlace: "Kiel" },
      lists: {},
      parents: { motherId: "" },
      addedPartnerIds: ["sibling1"],
      removedPartnerIds: ["partner"],
      addedChildIds: ["pgf"],
      removedChildIds: before.childIds.filter((id) => id !== "child1"),
    });
  });
});

describe("personToFormValues", () => {
  it("resolves father/mother from the family the person is a child in", () => {
    const me = people.find((p) => p.id === "me")!;
    const values = personToFormValues(me, { people, families });
    expect(values.fatherId).toBe("father");
    expect(values.motherId).toBe("mother");
  });

  it("resolves the partner from the family the person is a partner in", () => {
    const me = people.find((p) => p.id === "me")!;
    const values = personToFormValues(me, { people, families });
    expect(values.partnerIds).toEqual(["partner"]);
  });

  it("resolves the children", () => {
    const father = people.find((p) => p.id === "father")!;
    expect(personToFormValues(father, { people, families }).childIds).toEqual(["me", "sibling1"]);
  });

  it("leaves father/mother/partner empty for a person with none on record", () => {
    const pgf = people.find((p) => p.id === "pgf")!;
    const values = personToFormValues(pgf, { people, families });
    expect(values.fatherId).toBe("");
    expect(values.motherId).toBe("");
    expect(values.partnerIds).toEqual(["pgm"]);
  });
});
