import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Toolbar } from "./Toolbar";

function renderToolbar(overrides: Partial<Parameters<typeof Toolbar>[0]> = {}) {
  const props = {
    isPhone: false,
    activeView: "classic" as const,
    onChangeView: vi.fn(),
    showSiblings: true,
    onToggleSiblings: vi.fn(),
    onAddPerson: vi.fn(),
    onShowPeople: vi.fn(),
    isImporting: false,
    onImport: vi.fn(),
    onExport: vi.fn(),
    onShowSnapshots: vi.fn(),
    account: { onChangePassword: vi.fn(), onLogout: vi.fn() },
    ...overrides,
  };
  render(<Toolbar {...props} />);
  return props;
}
const more = () => screen.getByRole("button", { name: "Weitere Aktionen" });
async function openLook() {
  await userEvent.click(more());
  await userEvent.click(screen.getByRole("button", { name: "Aussehen" }));
}

describe("Toolbar", () => {
  it("switches the view and marks the active one", async () => {
    const { onChangeView } = renderToolbar();
    expect(screen.getByRole("button", { name: "Klassisch" })).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(screen.getByRole("button", { name: "Rund" }));
    expect(onChangeView).toHaveBeenCalledWith("radial");
  });

  it("runs an action from the menu and closes it", async () => {
    const { onExport } = renderToolbar();
    expect(screen.queryByText("GEDCOM exportieren")).not.toBeInTheDocument();
    await userEvent.click(more());
    await userEvent.click(screen.getByText("GEDCOM exportieren"));
    expect(onExport).toHaveBeenCalled();
    expect(screen.queryByText("GEDCOM exportieren")).not.toBeInTheDocument();
  });

  it("closes the menu with Escape and returns the focus", async () => {
    renderToolbar();
    await userEvent.click(more());
    await userEvent.tab();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByText("Abmelden")).not.toBeInTheDocument();
    expect(more()).toHaveFocus();
  });

  it("closes the menu when pressing elsewhere", async () => {
    renderToolbar();
    await userEvent.click(more());
    fireEvent.pointerDown(document.body);
    expect(screen.queryByText("Abmelden")).not.toBeInTheDocument();
  });

  it("offers siblings only in the classic view", async () => {
    renderToolbar({ activeView: "radial" });
    await userEvent.click(more());
    expect(screen.queryByText("Geschwister anzeigen")).not.toBeInTheDocument();
  });

  it("has no account actions in the demo", async () => {
    renderToolbar({ account: undefined });
    await userEvent.click(more());
    expect(screen.queryByText("Abmelden")).not.toBeInTheDocument();
  });

  it("keeps the view switch in the menu on a phone", async () => {
    renderToolbar({ isPhone: true });
    expect(screen.queryByRole("button", { name: "Rund" })).not.toBeInTheDocument();
    await userEvent.click(more());
    expect(screen.getByRole("button", { name: "Rund" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Neue Person" })).toBeInTheDocument();
  });

  it("keeps the focus in the menu when going to the settings and back", async () => {
    renderToolbar();
    await openLook();
    expect(screen.getByRole("button", { name: "Zurück" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(screen.getByRole("button", { name: "Aussehen" })).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await userEvent.click(more());
    expect(screen.getByText("GEDCOM exportieren")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Aussehen" })).not.toHaveFocus();
  });

  it("changes brightness and accent colour", async () => {
    renderToolbar();
    await openLook();
    expect(screen.getByRole("button", { name: "Dunkel" })).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(screen.getByRole("button", { name: "Hell" }));
    await userEvent.click(screen.getByRole("button", { name: "Violett" }));
    expect(screen.getByRole("button", { name: "Hell" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Violett" })).toHaveAttribute("aria-pressed", "true");
    expect(document.documentElement.dataset).toMatchObject({ theme: "light", accent: "violet" });
  });

  it("changes the strength of the glass", async () => {
    renderToolbar();
    await openLook();
    fireEvent.change(screen.getByRole("slider", { name: /Glaseffekt/ }), { target: { value: "20" } });
    expect(screen.getByText("20 %")).toBeInTheDocument();
    expect(document.documentElement.style.getPropertyValue("--glass-strength")).toBe("0.2");
  });
});
