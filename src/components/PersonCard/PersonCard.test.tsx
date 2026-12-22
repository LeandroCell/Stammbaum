import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi } from "vitest";
import { PersonCard } from "./PersonCard";
import type { Person } from "../../data/types";

const person: Person = { id: "me", firstName: "Max", lastName: "Berger", birthDate: "1976-06-18" };

function renderCard(overrides: Partial<Person> = {}, onSelect = vi.fn()) {
  render(
    <PersonCard
      person={{ ...person, ...overrides }}
      x={0}
      y={0}
      isSelected={false}
      currentYear={2026}
      onSelect={onSelect}
    />
  );
  return onSelect;
}

describe("PersonCard", () => {
  it("shows name, initials and birth year", () => {
    renderCard();
    expect(screen.getByRole("button")).toHaveAccessibleName("Max Berger 1976");
    expect(screen.getByText("MB")).toBeInTheDocument();
  });

  it("shows a photo instead of the initials", () => {
    renderCard({ photos: [{ id: "p", url: "https://example.com/a.jpg" }] });
    expect(screen.getByRole("button").querySelector("img")).toHaveAttribute("src", "https://example.com/a.jpg");
    expect(screen.queryByText("MB")).not.toBeInTheDocument();
  });

  it("calls onSelect with the person's id when clicked, also twice", async () => {
    const onSelect = renderCard();
    await userEvent.dblClick(screen.getByRole("button"));
    expect(onSelect).toHaveBeenCalledWith("me");
  });

  it.each([
    ["male", "männlich"],
    ["female", "weiblich"],
  ] as const)("shows a sign for %s", (gender, label) => {
    renderCard({ gender });
    expect(screen.getByRole("img", { name: label })).toBeInTheDocument();
    expect(screen.getByRole("button")).toHaveAccessibleName(`Max Berger ${label} 1976`);
  });

  it.each([undefined, "other"] as const)("shows no sign for %s", (gender) => {
    renderCard({ gender });
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });
});
