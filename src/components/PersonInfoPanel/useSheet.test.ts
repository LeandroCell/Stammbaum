import { describe, expect, it } from "vitest";
import { settleSheet } from "./useSheet";

describe("settleSheet", () => {
  it.each([
    ["stays half open after a small movement", 0.4, 0, "half", "half"],
    ["opens fully when pulled up far enough", 0.7, 0, "half", "full"],
    ["falls back to half", 0.6, 0, "full", "half"],
    ["closes when pulled down far", 0.2, 0, "half", "closed"],
    ["follows a flick up", 0.5, -1, "half", "full"],
    ["closes with a flick down from half", 0.44, 1, "half", "closed"],
    ["stops at half with a flick down from full", 0.8, 1, "full", "half"],
    ["closes with a long flick down from full", 0.3, 1, "full", "closed"],
  ] as const)("%s", (_case, covered, speed, from, expected) => {
    expect(settleSheet(covered, speed, from)).toBe(expected);
  });
});
