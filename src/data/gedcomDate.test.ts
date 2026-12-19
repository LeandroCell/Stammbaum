import { describe, expect, it } from "vitest";
import { fromGedcomDate, toGedcomDate } from "./gedcomDate";

describe("GEDCOM dates", () => {
  it.each([
    ["3 MAY 1890", "1890-05-03"],
    ["MAY 1890", "1890-05"],
    ["1890", "1890"],
    ["ABT 1890", "um 1890"],
    ["BEF MAY 1890", "vor 1890-05"],
    ["AFT 3 MAY 1890", "nach 1890-05-03"],
    ["BET 1889 AND 1891", "1889–1891"],
    ["(im Krieg)", "im Krieg"],
    ["(ca. 1890)", "ca. 1890"],
    ["@#DJULIAN@ 3 MAY 1700", "@#DJULIAN@ 3 MAY 1700"],
    ["850", "850"],
    ["1699/00", "1699/00"],
    ["FROM 1890", "FROM 1890"],
    ["INT 1890 (laut Opa)", "INT 1890 (laut Opa)"],
  ])("%s and %s mean the same", (gedcom, stored) => {
    expect(fromGedcomDate(gedcom)).toBe(stored);
    expect(toGedcomDate(stored)).toBe(gedcom);
  });

  it.each([
    ["EST 1890", "um 1890"],
    ["CAL 1890", "um 1890"],
    ["FROM 1889 TO 1891", "1889–1891"],
    ["03 may 1890", "1890-05-03"],
    ["@#DGREGORIAN@ 3 MAY 1890", "1890-05-03"],
    ["31 FEB 1890", "31 FEB 1890"],
    ["12 MAI 1890", "12 MAI 1890"],
  ])("reads %s as %s", (gedcom, stored) => {
    expect(fromGedcomDate(gedcom)).toBe(stored);
  });

  it("writes what isn't a date as a phrase", () => {
    expect(toGedcomDate("1890-13-01")).toBe("(1890-13-01)");
    expect(toGedcomDate("12.03.1890")).toBe("(12.03.1890)");
  });
});
