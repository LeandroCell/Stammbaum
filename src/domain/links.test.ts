import { describe, expect, it } from "vitest";
import { isFileOrWebLink, isWebLink } from "./links";

const file = "/api/files/3f2b8c1e-5a77-4c0e-9d55-0123456789ab";

describe("links", () => {
  it("accepts web addresses everywhere and uploaded files only for photos and documents", () => {
    expect(isWebLink("https://example.com/a.jpg")).toBe(true);
    expect(isFileOrWebLink("https://example.com/a.jpg")).toBe(true);
    expect(isFileOrWebLink(file)).toBe(true);
    expect(isWebLink(file)).toBe(false);
  });

  it.each(["javascript:alert(1)", "data:image/png;base64,AA", "data:application/pdf,x", "/api/session", `${file}/../../tree`, `${file}?x`, "//evil.test", "https:// "])(
    "rejects %s",
    (url) => expect(isFileOrWebLink(url)).toBe(false)
  );
});
