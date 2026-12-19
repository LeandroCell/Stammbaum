import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { people } from "../../data/sampleData";
import { PeopleDialog } from "./PeopleDialog";

const rows = () => screen.queryAllByRole("listitem").map((row) => row.textContent);

describe("PeopleDialog", () => {
  it("lists everyone, also someone without any relatives", () => {
    const alone = { id: "alone", firstName: "Otto", lastName: "Allein" };
    render(<PeopleDialog people={[...people, alone]} onSelect={vi.fn()} onClose={vi.fn()} />);
    expect(rows()).toHaveLength(people.length + 1);
    expect(screen.getByRole("status")).toHaveTextContent(`${people.length + 1} Personen`);
    expect(screen.getByText("Otto Allein")).toBeInTheDocument();
  });

  it("searches, says how many it found and chooses one", async () => {
    const onSelect = vi.fn();
    render(<PeopleDialog people={people} onSelect={onSelect} onClose={vi.fn()} />);
    expect(screen.getByLabelText("Name suchen")).toHaveFocus();
    await userEvent.keyboard("max berg");
    expect(rows()).toHaveLength(1);
    expect(screen.getByRole("status")).toHaveTextContent(`1 von ${people.length}`);
    await userEvent.click(screen.getByRole("button", { name: /Max Berger/ }));
    expect(onSelect).toHaveBeenCalledWith("me");
  });

  it("says when nobody fits", async () => {
    render(<PeopleDialog people={people} onSelect={vi.fn()} onClose={vi.fn()} />);
    await userEvent.keyboard("xyz");
    expect(screen.getByText("Niemand gefunden")).toBeInTheDocument();
  });

  it("sorts by birth", async () => {
    render(<PeopleDialog people={people} onSelect={vi.fn()} onClose={vi.fn()} />);
    await userEvent.selectOptions(screen.getByLabelText("Sortieren"), "Geburtsjahr");
    const years = rows().map((text) => Number(text!.match(/\d{4}/)?.[0] ?? Infinity));
    expect(years).toEqual([...years].sort((a, b) => a - b));
  });
});
