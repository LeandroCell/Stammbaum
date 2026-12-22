import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SnapshotsDialog } from "./SnapshotsDialog";

const snapshots = [
  { id: 2, savedAt: "2025-12-22T13:32:00Z", savedBy: "Leandro", peopleCount: 12 },
  { id: 1, savedAt: "2025-12-03T08:05:00Z", savedBy: null, peopleCount: 1 },
];

const withinDay = (day: string) => within(screen.getByRole("region", { name: day }));

function renderDialog(props: Partial<Parameters<typeof SnapshotsDialog>[0]> = {}) {
  const all = {
    currentCount: 3,
    onLoad: vi.fn().mockResolvedValue(snapshots),
    onRestore: vi.fn().mockResolvedValue(undefined),
    onDeleteAll: vi.fn().mockResolvedValue(undefined),
    onClose: vi.fn(),
    ...props,
  };
  render(<SnapshotsDialog {...all} />);
  return all;
}

describe("SnapshotsDialog", () => {
  it("lists every state with date, user and size", async () => {
    renderDialog();
    expect(screen.getByText("Wird geladen …")).toBeInTheDocument();
    const day = await screen.findByRole("region", { name: "22. Dezember 2025" });
    expect(within(day).getByRole("button")).toHaveTextContent(/^\d\d:32 UhrLeandro, 12 Personen$/);
    expect(withinDay("3. Dezember 2025").getByRole("button")).toHaveTextContent(/^\d\d:05 Uhr1 Person$/);
  });

  it("names the last two days", async () => {
    const at = (daysAgo: number, id: number) => {
      const now = new Date();
      const savedAt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo, 12, id).toISOString();
      return { id, savedAt, savedBy: null, peopleCount: 1 };
    };
    renderDialog({ onLoad: vi.fn().mockResolvedValue([at(0, 4), at(0, 3), at(1, 2), at(2, 1)]) });
    await screen.findByRole("region", { name: "Heute" });
    expect(withinDay("Heute").getAllByRole("button")).toHaveLength(2);
    expect(withinDay("Gestern").getAllByRole("button")).toHaveLength(1);
    expect(screen.getAllByRole("region")).toHaveLength(3);
  });

  it("restores only after a confirmation that names what is replaced", async () => {
    const { onRestore, onClose } = renderDialog();
    await userEvent.click(await screen.findByRole("button", { name: /:05 Uhr/ }));
    expect(screen.getByRole("alertdialog")).toHaveTextContent("mit 1 Person ersetzt den jetzigen Stammbaum mit 3 Personen");
    await userEvent.click(screen.getByRole("button", { name: "Abbrechen" }));
    expect(onRestore).not.toHaveBeenCalled();

    await userEvent.click(await screen.findByRole("button", { name: /:05 Uhr/ }));
    await userEvent.click(screen.getByRole("button", { name: "Wiederherstellen" }));
    expect(onRestore).toHaveBeenCalledExactlyOnceWith(1);
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  });

  it("stays open while restoring and says why it failed", async () => {
    let fail = (_error: Error) => {};
    const onRestore = vi.fn(() => new Promise<void>((_resolve, reject) => (fail = reject)));
    const { onClose } = renderDialog({ onRestore });
    await userEvent.click(await screen.findByRole("button", { name: /:05 Uhr/ }));
    await userEvent.dblClick(screen.getByRole("button", { name: "Wiederherstellen" }));
    await userEvent.keyboard("{Escape}");
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(onRestore).toHaveBeenCalledOnce();

    fail(new Error("Der Server ist nicht erreichbar."));
    expect(await screen.findByRole("alert")).toHaveTextContent("Der Server ist nicht erreichbar.");
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Wiederherstellen" })).toBeEnabled();
  });

  it("deletes all states only after a confirmation and then shows none", async () => {
    const onLoad = vi.fn().mockResolvedValueOnce(snapshots).mockResolvedValue([]);
    const { onDeleteAll, onClose } = renderDialog({ onLoad });
    await userEvent.click(await screen.findByRole("button", { name: "Alle älteren Stände löschen" }));
    expect(screen.getByRole("alertdialog")).toHaveTextContent("nicht rückgängig");
    expect(onDeleteAll).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Endgültig löschen" }));
    expect(onDeleteAll).toHaveBeenCalledOnce();
    expect(await screen.findByText(/Noch kein Stand gesichert/)).toBeInTheDocument();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    // The button that had it is gone.
    expect(screen.getByRole("button", { name: "Schließen" })).toHaveFocus();
    expect(screen.queryByRole("button", { name: "Alle älteren Stände löschen" })).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("explains a missing list and tries again", async () => {
    const onLoad = vi.fn().mockRejectedValueOnce(new Error("Serverfehler (500).")).mockResolvedValue([]);
    renderDialog({ onLoad });
    expect(await screen.findByRole("alert")).toHaveTextContent("Serverfehler (500).");
    await userEvent.click(screen.getByRole("button", { name: "Erneut versuchen" }));
    expect(await screen.findByText(/Noch kein Stand gesichert/)).toBeInTheDocument();
  });
});
