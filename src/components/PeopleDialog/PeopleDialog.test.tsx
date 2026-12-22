import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { people } from "../../data/sampleData";
import { PeopleDialog } from "./PeopleDialog";

const rows = () => screen.queryAllByRole("listitem").map((row) => row.textContent);

describe("PeopleDialog", () => {
  it("lists everyone, also someone without any relatives", () => {
    const alone = { id: "alone", firstName: "Otto", lastName: "Allein" };
    render(<PeopleDialog people={[...people, alone]} onSelect={vi.fn()} onCenter={vi.fn()} onClose={vi.fn()} />);
    expect(rows()).toHaveLength(people.length + 1);
    expect(screen.getByRole("status")).toHaveTextContent(`${people.length + 1} Personen`);
    expect(screen.getByText("Otto Allein")).toBeInTheDocument();
  });

  it("searches, says how many it found and chooses one", async () => {
    const onSelect = vi.fn();
    render(<PeopleDialog people={people} onSelect={onSelect} onCenter={vi.fn()} onClose={vi.fn()} />);
    expect(screen.getByLabelText("Name suchen")).toHaveFocus();
    await userEvent.keyboard("max berg");
    expect(rows()).toHaveLength(1);
    expect(screen.getByRole("status")).toHaveTextContent(`1 von ${people.length}`);
    await userEvent.click(screen.getByRole("button", { name: /Max Berger/ }));
    expect(onSelect).toHaveBeenCalledWith("me");
  });

  it("says when nobody fits", async () => {
    render(<PeopleDialog people={people} onSelect={vi.fn()} onCenter={vi.fn()} onClose={vi.fn()} />);
    await userEvent.keyboard("xyz");
    expect(screen.getByText("Niemand gefunden")).toBeInTheDocument();
  });

  it("sorts by birth", async () => {
    render(<PeopleDialog people={people} onSelect={vi.fn()} onCenter={vi.fn()} onClose={vi.fn()} />);
    await userEvent.selectOptions(screen.getByLabelText("Sortieren"), "Geburtsjahr");
    const years = rows().map((text) => Number(text!.match(/\d{4}/)?.[0] ?? Infinity));
    expect(years).toEqual([...years].sort((a, b) => a - b));
  });

  it("centers the youngest person, but doesn't offer it while searching", async () => {
    const onCenter = vi.fn();
    render(<PeopleDialog people={people} onSelect={vi.fn()} onCenter={onCenter} onClose={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: "Jüngste Person" }));
    expect(people.find((p) => p.id === onCenter.mock.calls[0][0])?.firstName).toBe("Ben");
    await userEvent.type(screen.getByLabelText("Name suchen"), "max");
    expect(screen.queryByRole("button", { name: "Jüngste Person" })).not.toBeInTheDocument();
  });

  it("offers no youngest person when no birth is known", () => {
    const unknown = [{ id: "a", firstName: "Otto", lastName: "Allein" }];
    render(<PeopleDialog people={unknown} onSelect={vi.fn()} onCenter={vi.fn()} onClose={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "Jüngste Person" })).not.toBeInTheDocument();
  });
});
