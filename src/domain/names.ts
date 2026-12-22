import type { Person } from "../data/types.js";

// Files from other programs also hold people whose name nobody knows.
export function nameOf({ firstName, lastName }: Pick<Person, "firstName" | "lastName">): string {
  return `${firstName} ${lastName}`.trim() || "Unbekannt";
}
