import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { PasswordDialog } from "./PasswordDialog";

async function submit(current: string, next: string, repeated = next) {
  await userEvent.type(screen.getByLabelText("Aktuelles Passwort"), current);
  await userEvent.type(screen.getByLabelText("Neues Passwort"), next);
  await userEvent.type(screen.getByLabelText("Neues Passwort wiederholen"), repeated);
  await userEvent.click(screen.getByRole("button", { name: "Passwort ändern" }));
}

describe("PasswordDialog", () => {
  it("changes the password and confirms it", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<PasswordDialog onSubmit={onSubmit} onClose={vi.fn()} />);
    await submit("altes-Passwort", "neues-Passwort");
    expect(onSubmit).toHaveBeenCalledWith("altes-Passwort", "neues-Passwort");
    expect(await screen.findByRole("status")).toHaveTextContent("geändert");
  });

  it.each([
    ["5zeic", "5zeic", "mindestens 6 Zeichen"],
    ["neues-Passwort", "neues-Pasword", "stimmen nicht überein"],
  ])("doesn't send %s / %s", async (next, repeated, message) => {
    const onSubmit = vi.fn();
    render(<PasswordDialog onSubmit={onSubmit} onClose={vi.fn()} />);
    await submit("altes-Passwort", next, repeated);
    expect(screen.getByRole("alert")).toHaveTextContent(message);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("shows why the server refused", async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error("Das aktuelle Passwort ist falsch."));
    render(<PasswordDialog onSubmit={onSubmit} onClose={vi.fn()} />);
    await submit("falsch", "neues-Passwort");
    expect(await screen.findByRole("alert")).toHaveTextContent("Das aktuelle Passwort ist falsch.");
  });
});
