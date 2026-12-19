import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi } from "vitest";
import { TreeCanvas } from "./TreeCanvas";
import { classicLayout } from "../../layout/classicLayout";
import { people, families } from "../../data/sampleData";
import type { Person } from "../../data/types";

function tree(selectedPersonId: string | null = null, onSelectPerson = () => {}, shownPeople: Person[] = people) {
  return (
    <TreeCanvas
      people={shownPeople}
      families={families}
      centerPersonId="me"
      layoutFn={classicLayout}
      selectedPersonId={selectedPersonId}
      onSelectPerson={onSelectPerson}
    />
  );
}
const highlighted = (container: HTMLElement) =>
  [...container.querySelectorAll("[data-highlighted]")].map((path) => path.getAttribute("data-highlighted"));
const layer = (container: HTMLElement) => container.querySelector("main")!.firstElementChild as HTMLElement;

describe("TreeCanvas", () => {
  it("shows cards for the center person and their relatives", () => {
    render(tree());
    expect(screen.getByText("Max Berger")).toBeInTheDocument();
    expect(screen.getByText("Thomas Berger")).toBeInTheDocument();
  });

  it("calls onSelectPerson when a card is clicked", async () => {
    const onSelectPerson = vi.fn();
    render(tree(null, onSelectPerson));
    await userEvent.click(screen.getByText("Thomas Berger"));
    expect(onSelectPerson).toHaveBeenCalledWith("father");
  });

  it("joins every couple and leads to their children", () => {
    const { container } = render(tree());
    const family = families.find((f) => f.childrenIds.includes("me"))!;
    expect(container.querySelector(`[data-connector="${family.id}-parents"]`)).toBeInTheDocument();
    expect(container.querySelector(`[data-connector="${family.id}-child-me"]`)).toBeInTheDocument();
  });

  it("changes the highlighted line of descent with the selection", () => {
    const { container, rerender } = render(tree());
    const all = highlighted(container);
    rerender(tree("pgf"));
    expect(highlighted(container).length).toBeLessThan(all.length);
    expect(highlighted(container).some((id) => id!.endsWith("-child-me"))).toBe(true);
    expect(highlighted(container).some((id) => id!.endsWith("-child-mother"))).toBe(false);
  });

  it("zooms with the buttons and shows everyone again", async () => {
    const { container } = render(tree());
    const start = layer(container).style.transform;
    await userEvent.click(screen.getByRole("button", { name: "Vergrößern" }));
    expect(layer(container).style.transform).not.toBe(start);
    await userEvent.click(screen.getByRole("button", { name: "Alles zeigen" }));
    expect(layer(container).style.transform).toBe(start);
  });

  it("stays where it is when only a name changes", async () => {
    const { container, rerender } = render(tree());
    await userEvent.click(screen.getByRole("button", { name: "Verkleinern" }));
    const moved = layer(container).style.transform;
    rerender(tree(null, undefined, people.map((p) => (p.id === "me" ? { ...p, firstName: "Moritz" } : p))));
    expect(screen.getByText("Moritz Berger")).toBeInTheDocument();
    expect(layer(container).style.transform).toBe(moved);
  });
});
