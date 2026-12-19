import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import App from "./App";
import { useTreeStore } from "./state/useTreeStore";
import { useFamilyData } from "./data/useFamilyData";
import { stubTreeServer } from "./test/fakeServer";

const initialTreeState = useTreeStore.getState();
const initialFamilyState = useFamilyData.getState();

async function renderLoadedApp() {
  render(<App />);
  await screen.findByRole("heading", { name: "Stammbaum" });
}

const openMenu = () => userEvent.click(screen.getByRole("button", { name: "Weitere Aktionen" }));

describe("App", () => {
  beforeEach(() => {
    useTreeStore.setState({ ...initialTreeState, centerPersonId: "me" }, true);
    useFamilyData.setState(initialFamilyState, true);
    stubTreeServer();
  });

  it("starts with the person who has the most known ancestors", async () => {
    useTreeStore.setState(initialTreeState, true);
    await renderLoadedApp();
    expect(screen.getByText("Ben Berger")).toBeInTheDocument();
  });

  it("offers no editing until the tree has arrived", async () => {
    const { fetchMock } = stubTreeServer();
    let deliver = () => {};
    const answer = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementationOnce(async (...args) => {
      await new Promise<void>((resolve) => (deliver = resolve));
      return answer(...args);
    });
    render(<App />);
    expect(screen.getByRole("status")).toHaveTextContent("wird geladen");
    expect(screen.queryByRole("button", { name: "Neue Person" })).not.toBeInTheDocument();

    deliver();
    expect(await screen.findByRole("button", { name: "Neue Person" })).toBeInTheDocument();
  });

  it("adds a person only once when 'Speichern' is clicked twice", async () => {
    const { fetchMock } = stubTreeServer();
    await renderLoadedApp();
    const answer = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation(async (...args) => {
      await new Promise((resolve) => setTimeout(resolve, 30));
      return answer(...args);
    });
    await userEvent.click(screen.getByRole("button", { name: "Neue Person" }));
    await userEvent.type(screen.getByLabelText(/Vorname/), "Nina");
    await userEvent.type(screen.getByLabelText(/Nachname/), "Berger");
    await userEvent.dblClick(screen.getByText("Speichern"));

    await waitFor(() => expect(screen.queryByRole("heading", { name: "Neue Person" })).not.toBeInTheDocument());
    expect(useFamilyData.getState().people.filter((p) => p.firstName === "Nina")).toHaveLength(1);
  });

  it("asks to retry instead of showing sample data when the server is down", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    render(<App />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Der Server ist nicht erreichbar.");
    expect(screen.queryByText("Max Berger")).not.toBeInTheDocument();

    stubTreeServer();
    await userEvent.click(screen.getByRole("button", { name: "Erneut versuchen" }));
    expect(await screen.findByText("Anna Berger")).toBeInTheDocument();
  });

  it("renders the app title", async () => {
    await renderLoadedApp();
    expect(screen.getByText("Stammbaum")).toBeInTheDocument();
  });

  it("opens the info panel with the clicked person's details", async () => {
    await renderLoadedApp();
    await userEvent.click(screen.getByText("Thomas Berger"));
    expect(screen.getByText("Zentrieren")).toBeInTheDocument();
    expect(screen.getByText("Geboren am 21. September 1958 in München")).toBeInTheDocument();
  });

  it("re-centers the tree on the selected person, showing their ancestors instead of their descendants", async () => {
    await renderLoadedApp();
    await userEvent.click(screen.getByText("Thomas Berger"));
    await userEvent.click(screen.getByText("Zentrieren"));
    // Karl Berger is Thomas's own father — newly visible now that Thomas is
    // the center. Max Berger was only visible before as Thomas's
    // descendant, which centering must not show anymore.
    expect(screen.getByText("Karl Berger")).toBeInTheDocument();
    expect(screen.queryByText("Max Berger")).not.toBeInTheDocument();
    expect(screen.queryByText("Zentrieren")).not.toBeInTheDocument();
  });

  it("jumps from the list to someone the tree doesn't show", async () => {
    await renderLoadedApp();
    await userEvent.click(screen.getByRole("button", { name: "Rund" }));
    expect(screen.queryByText("Julia Berger")).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Person suchen" }));
    await userEvent.type(screen.getByLabelText("Name suchen"), "julia");
    await userEvent.click(screen.getByRole("button", { name: /Julia Berger/ }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Julia Berger" })).toHaveFocus();
    expect(useTreeStore.getState().centerPersonId).not.toBe("me");
  });

  it("jumps to a relative and keeps the tree when they are in it", async () => {
    await renderLoadedApp();
    await userEvent.click(screen.getByText("Max Berger"));
    const panel = screen.getByRole("complementary", { name: "Person" });
    await userEvent.click(within(panel).getByRole("button", { name: /Thomas Berger/ }));
    expect(screen.getByRole("heading", { name: "Thomas Berger" })).toHaveFocus();
    expect(useTreeStore.getState().centerPersonId).toBe("me");
  });

  it("switches to the radial view hiding the sibling that the classic view shows", async () => {
    await renderLoadedApp();
    expect(screen.getByText("Julia Berger")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Rund" }));

    expect(screen.queryByText("Julia Berger")).not.toBeInTheDocument();
  });

  it("adds a new person connected as a child of the center person", async () => {
    await renderLoadedApp();
    await userEvent.click(screen.getByRole("button", { name: "Neue Person" }));

    await userEvent.type(screen.getByLabelText(/Vorname/), "Nina");
    await userEvent.type(screen.getByLabelText(/Nachname/), "Berger");
    await userEvent.type(screen.getByLabelText("Vater"), "Max");
    await userEvent.click(screen.getByText("Max Berger (1988)"));
    await userEvent.click(screen.getByText("Speichern"));

    expect(screen.queryByRole("heading", { name: "Neue Person" })).not.toBeInTheDocument();

    // Descendants of the centered person (Max) are never shown, so confirm
    // the link was actually made by checking the underlying data instead.
    const state = useFamilyData.getState();
    const nina = state.people.find((p) => p.firstName === "Nina" && p.lastName === "Berger");
    expect(nina).toBeDefined();
    const family = state.families.find((f) => f.childrenIds.includes(nina!.id));
    expect(family?.partnerIds).toContain("me");
  });

  it("edits an existing person's details via the info panel", async () => {
    await renderLoadedApp();
    await userEvent.click(screen.getByText("Thomas Berger"));
    await userEvent.click(screen.getByText("Bearbeiten"));

    const birthPlaceInput = screen.getByLabelText("Geburtsort");
    await userEvent.clear(birthPlaceInput);
    await userEvent.type(birthPlaceInput, "Stuttgart");
    await userEvent.click(screen.getByText("Speichern"));

    expect(screen.queryByRole("heading", { name: "Person bearbeiten" })).not.toBeInTheDocument();
    expect(screen.getByText("Geboren am 21. September 1958 in Stuttgart")).toBeInTheDocument();
  });

  it("re-opens the panel when clicking the same person again after collapsing it", async () => {
    await renderLoadedApp();
    await userEvent.click(screen.getByText("Thomas Berger"));
    await userEvent.click(screen.getByLabelText("Info-Panel ausblenden"));
    expect(screen.getByRole("complementary", { hidden: true })).toHaveAttribute("aria-hidden", "true");

    await userEvent.click(screen.getByText("Thomas Berger", { selector: ".truncate" }));
    expect(screen.getByRole("complementary", { hidden: true })).toHaveAttribute("aria-hidden", "false");
  });

  it("opens the info panel on double-click and doesn't zoom the canvas", async () => {
    await renderLoadedApp();
    await userEvent.dblClick(screen.getByText("Thomas Berger"));
    expect(screen.getByRole("complementary", { hidden: true })).toHaveAttribute("aria-hidden", "false");
    expect(screen.getByText("Zentrieren")).toBeInTheDocument();
  });

  describe("with an edit not saved yet", () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    async function failToSave(response: () => Promise<Response>) {
      const { fetchMock } = stubTreeServer();
      await renderLoadedApp();
      fetchMock.mockImplementationOnce(response);
      await useFamilyData.getState().savePerson({ id: "me", fields: { birthPlace: "Hamburg" } });
    }
    const unreachable = () => Promise.reject(new TypeError("Failed to fetch"));
    const leavePage = () => {
      const event = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };

    it("warns before leaving the page, but not once it is saved", async () => {
      await failToSave(unreachable);
      expect(leavePage()).toBe(true);
      await userEvent.click(await screen.findByText("Erneut versuchen"));
      await screen.findByText("Gespeichert");
      expect(leavePage()).toBe(false);
    });

    it("asks before signing out and before discarding", async () => {
      const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
      await failToSave(unreachable);
      await openMenu();
      await userEvent.click(screen.getByText("Abmelden"));
      await userEvent.click(screen.getByText("Verwerfen"));
      expect(confirm).toHaveBeenCalledTimes(2);
      expect(useFamilyData.getState().unsavedEdits).toHaveLength(1);

      confirm.mockReturnValue(true);
      await userEvent.click(screen.getByText("Verwerfen"));
      await screen.findByText("Gespeichert");
      expect(useFamilyData.getState().unsavedEdits).toEqual([]);
    });

    it("keeps an open form while signing in again", async () => {
      await renderLoadedApp();
      await userEvent.click(screen.getByRole("button", { name: "Neue Person" }));
      await userEvent.type(screen.getByLabelText(/Vorname/), "Nina");
      act(() => useFamilyData.getState().requireLogin());
      expect(screen.getByRole("button", { name: "Anmelden" })).toBeInTheDocument();
      act(() => useFamilyData.setState({ needsLogin: false }));
      expect(screen.getByLabelText(/Vorname/)).toHaveValue("Nina");
    });

    it("lets no key typed into a form decide a conflict", async () => {
      const { stored } = stubTreeServer();
      await renderLoadedApp();
      await userEvent.click(screen.getByRole("button", { name: "Neue Person" }));
      await userEvent.type(screen.getByLabelText(/Vorname/), "Nina");
      await stored.save((await stored.load()).tree, 0);
      await act(() => useFamilyData.getState().savePerson({ id: "me", fields: { birthPlace: "Hamburg" } }));
      expect(screen.getByRole("alertdialog")).toHaveTextContent("Max Berger geändert");
      await userEvent.keyboard(" {Enter}");
      expect(screen.getByRole("alertdialog")).toBeInTheDocument();

      await userEvent.click(screen.getByText("Meine übernehmen"));
      await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
      expect(screen.getByLabelText(/Vorname/)).toHaveFocus();
    });
  });

  describe("deleting a person", () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it("removes the person from the tree after confirming deletion", async () => {
      vi.spyOn(window, "confirm").mockReturnValue(true);
      await renderLoadedApp();
      await userEvent.click(screen.getByText("Thomas Berger"));
      await userEvent.click(screen.getByText("Löschen"));

      expect(screen.queryByText("Thomas Berger")).not.toBeInTheDocument();
      expect(screen.queryByText("Zentrieren")).not.toBeInTheDocument();
    });
  });

  it("leads from an empty tree to the first person", async () => {
    stubTreeServer({ people: [], families: [] });
    await renderLoadedApp();
    expect(screen.getByRole("heading", { name: "Noch ist niemand eingetragen" })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /GEDCOM importieren/ })).toHaveLength(1);
    await userEvent.click(screen.getByRole("button", { name: "Erste Person anlegen" }));
    await userEvent.type(screen.getByLabelText(/Vorname/), "Nina");
    await userEvent.type(screen.getByLabelText(/Nachname/), "Berger");
    await userEvent.click(screen.getByText("Speichern"));
    expect(await screen.findByRole("button", { name: /Nina Berger/ })).toBeInTheDocument();
    expect(screen.queryByText("Erste Person anlegen")).not.toBeInTheDocument();
  });

  describe("GEDCOM-Import", () => {
    it("replaces the tree with the imported people and centers on the first one", async () => {
      await renderLoadedApp();
      const file = new File(
        ["0 HEAD\n0 @I1@ INDI\n1 NAME Erika /Muster/\n1 SEX F\n0 TRLR"],
        "test.ged",
        { type: "text/plain" }
      );

      const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
      await userEvent.upload(fileInput, file);
      const dialog = await screen.findByRole("alertdialog");
      expect(dialog).toHaveTextContent("1 Person");
      expect(screen.getByText("Max Berger")).toBeInTheDocument();
      await userEvent.click(screen.getByRole("button", { name: "Stammbaum ersetzen" }));

      expect(await screen.findByText("Erika Muster")).toBeInTheDocument();
      expect(screen.queryByText("Max Berger")).not.toBeInTheDocument();
    });

    it("changes nothing when the import is cancelled", async () => {
      await renderLoadedApp();
      const file = new File(["0 @I1@ INDI\n1 NAME Erika /Muster/"], "test.ged");
      await userEvent.upload(document.querySelector<HTMLInputElement>('input[type="file"]')!, file);
      await userEvent.click(await screen.findByRole("button", { name: "Abbrechen" }));
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
      expect(screen.getByText("Max Berger")).toBeInTheDocument();
      expect(useFamilyData.getState().unsavedEdits).toEqual([]);
    });

    it("shows a dismissible error and keeps the current tree when the file is invalid", async () => {
      await renderLoadedApp();
      const file = new File(["0 HEAD\n0 TRLR"], "empty.ged", { type: "text/plain" });

      const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
      await userEvent.upload(fileInput, file);

      expect(await screen.findByText(/Keine Personen/)).toBeInTheDocument();
      expect(screen.getByText("Max Berger")).toBeInTheDocument();

      await userEvent.click(screen.getByLabelText("Fehlermeldung schließen"));
      expect(screen.queryByText(/Keine Personen/)).not.toBeInTheDocument();
    });
  });

  describe("GEDCOM-Export", () => {
    afterEach(() => {
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    });

    it("builds a GEDCOM blob and triggers a file download", async () => {
      const objectUrl = "blob:mock-url";
      vi.stubGlobal("URL", {
        ...URL,
        createObjectURL: vi.fn(() => objectUrl),
        revokeObjectURL: vi.fn(),
      });
      const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

      await renderLoadedApp();
      await openMenu();
      await userEvent.click(screen.getByText("GEDCOM exportieren"));

      expect(URL.createObjectURL).toHaveBeenCalledWith(expect.any(Blob));
      expect(clickSpy).toHaveBeenCalled();
      expect(URL.revokeObjectURL).toHaveBeenCalledWith(objectUrl);
    });
  });
});
