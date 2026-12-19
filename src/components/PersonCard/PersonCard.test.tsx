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
      isOnLine={false}
      firstYear={1926}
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
    renderCard({ photos: [{ id: "p", url: "data:image/png;base64,AA" }] });
    expect(screen.getByRole("button").querySelector("img")).toHaveAttribute("src", "data:image/png;base64,AA");
    expect(screen.queryByText("MB")).not.toBeInTheDocument();
  });

  it("calls onSelect with the person's id when clicked, also twice", async () => {
    const onSelect = renderCard();
    await userEvent.dblClick(screen.getByRole("button"));
    expect(onSelect).toHaveBeenCalledWith("me");
  });

  describe("life line", () => {
    const bar = () => screen.getByTestId("life-line").firstElementChild as HTMLElement;

    it("reaches from birth to death on the shared time axis", () => {
      renderCard({ deathDate: "2001" });
      expect(bar().style.left).toContain("50%");
      expect(bar().style.width).toBe("25%");
    });

    it("reaches to the present for the living", () => {
      renderCard();
      expect(bar().style.width).toBe("50%");
    });

    it("is missing without a birth year", () => {
      renderCard({ birthDate: undefined });
      expect(screen.queryByTestId("life-line")).not.toBeInTheDocument();
    });
  });
});
