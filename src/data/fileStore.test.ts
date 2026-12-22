import { afterEach, describe, expect, it, vi } from "vitest";
import { isFileLink } from "../domain/links";
import { NotSignedInError } from "./api";
import { createHttpFileStore, createMemoryFileStore } from "./fileStore";
import { prepareUpload } from "./prepareUpload";

const file = new Blob(["%PDF-1.7"]);
const error = (status: number, message: string) => async () => Response.json({ error: { message } }, { status });

describe("file stores", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("keeps files of the demo in the page and never asks a server", async () => {
    let count = 0;
    vi.stubGlobal("URL", { createObjectURL: () => `blob:${++count}` });
    const store = createMemoryFileStore();
    const url = await store.save({ file, thumb: file });
    expect(isFileLink(url)).toBe(true);
    expect([store.srcOf(url), store.srcOf(url, "thumb")]).toEqual(["blob:1", "blob:2"]);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("leaves links to other sites alone", () => {
    const url = "https://example.com/a.jpg";
    expect(createHttpFileStore().srcOf(url, "thumb")).toBe(url);
    expect(createMemoryFileStore().srcOf(url, "thumb")).toBe(url);
  });

  it("passes on the server's reason and recognizes a missing session", async () => {
    vi.stubGlobal("fetch", error(413, "Zu groß."));
    await expect(createHttpFileStore().save({ file })).rejects.toThrow("Zu groß.");
    vi.stubGlobal("fetch", error(401, "Nicht angemeldet."));
    await expect(createHttpFileStore().save({ file })).rejects.toBeInstanceOf(NotSignedInError);
  });
});

// Photos need a real canvas, see e2e/files.spec.ts.
describe("prepareUpload for documents", () => {
  it("accepts a PDF of exactly 4 MB, but nothing larger", async () => {
    const start = "%PDF-1.7";
    const exact = new File([start, new Uint8Array(4 * 1024 * 1024 - start.length)], "a.pdf");
    expect(await prepareUpload("document", exact)).toEqual({ file: exact });
    await expect(prepareUpload("document", new File([exact, "x"], "b.pdf"))).rejects.toThrow("höchstens 4 MB");
  });

  it("looks at the content, not at the name", async () => {
    await expect(prepareUpload("document", new File(["<html>"], "a.pdf"))).rejects.toThrow("nur PDF-Dateien");
  });
});
