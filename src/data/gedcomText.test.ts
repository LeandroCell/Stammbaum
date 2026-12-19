import { describe, expect, it } from "vitest";
import { decodeGedcom } from "./gedcomText";

const bytes = (text: string, ...more: number[]) => new Uint8Array([...[...text].map((c) => c.charCodeAt(0)), ...more]);
const file = (charset: string, ...name: number[]) => bytes(`0 HEAD\n1 CHAR ${charset}\n0 @I1@ INDI\n1 NAME `, ...name);
const nameIn = (data: Uint8Array) => decodeGedcom(data).split("NAME ")[1];

describe("decodeGedcom", () => {
  it.each([
    // "Müß" in each of them.
    ["ANSEL", file("ANSEL", 0x4d, 0xe8, 0x75, 0xcf)],
    ["ANSI", file("ANSI", 0x4d, 0xfc, 0xdf)],
    ["IBMPC", file("IBMPC", 0x4d, 0x81, 0xe1)],
    ["MACINTOSH", file("MACINTOSH", 0x4d, 0x9f, 0xa7)],
    ["no known one", file("QUATSCH", 0x4d, 0xfc, 0xdf)],
    ["UTF-8", file("UTF-8", 0x4d, 0xc3, 0xbc, 0xc3, 0x9f)],
    ["UTF-8 that claims to be ANSEL", file("ANSEL", 0x4d, 0xc3, 0xbc, 0xc3, 0x9f)],
  ])("reads %s", (_name, data) => {
    expect(nameIn(data)).toBe("Müß");
  });

  it.each([true, false])("reads UTF-16, little endian: %s", (isLittle) => {
    const text = "0 HEAD\n1 NAME Müß";
    for (const mark of ["\ufeff", ""]) {
      const data = new Uint8Array((text.length + mark.length) * 2);
      const view = new DataView(data.buffer);
      [...(mark + text)].forEach((c, i) => view.setUint16(i * 2, c.charCodeAt(0), isLittle));
      expect(nameIn(data)).toBe("Müß");
    }
  });

  it("knows every character of the DOS set", () => {
    const text = decodeGedcom(file("IBM850", ...Array.from({ length: 128 }, (_, i) => i + 128)));
    expect(text).not.toContain("undefined");
    expect(text.endsWith("\u00a0")).toBe(true);
  });
});
