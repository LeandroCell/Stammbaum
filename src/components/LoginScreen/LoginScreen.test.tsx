import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi } from "vitest";
import { LoginScreen } from "./LoginScreen";

async function submit(name: string, password: string) {
  await userEvent.type(screen.getByLabelText("Name"), name);
  await userEvent.type(screen.getByLabelText("Passwort"), password);
  await userEvent.click(screen.getByRole("button", { name: "Anmelden" }));
}

describe("LoginScreen", () => {
  it("passes on the entered name and password", async () => {
    const onLogin = vi.fn().mockResolvedValue(undefined);
    render(<LoginScreen onLogin={onLogin} />);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await submit("Leandro", "geheim123");
    expect(onLogin).toHaveBeenCalledWith("Leandro", "geheim123");
  });

  it("shows why signing in failed and allows another try", async () => {
    render(<LoginScreen onLogin={vi.fn().mockRejectedValue(new Error("Zu viele Fehlversuche."))} />);
    await submit("Leandro", "falsch");
    expect(await screen.findByRole("alert")).toHaveTextContent("Zu viele Fehlversuche.");
    expect(screen.getByRole("button", { name: "Anmelden" })).toBeEnabled();
  });
});
