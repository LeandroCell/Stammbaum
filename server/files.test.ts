// @vitest-environment node
import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "./db.js";
import { storeFile } from "./files.js";
import { type Call, createSignedInClient, createTestClient } from "./testClient.js";
import { createTestDb } from "./testDb.js";

const jpeg = (...rest: number[]) => new Uint8Array([0xff, 0xd8, 0xff, 0xe0, ...rest]);
const pdf = (size = 20) => {
  const bytes = new Uint8Array(size);
  bytes.set(new TextEncoder().encode("%PDF-1.7\n"));
  return bytes;
};

const largeJpeg = (size: number) => {
  const bytes = new Uint8Array(size);
  bytes.set(jpeg());
  return bytes;
};

function form(parts: Record<string, Uint8Array<ArrayBuffer> | string>): FormData {
  const body = new FormData();
  for (const [name, part] of Object.entries(parts)) {
    body.set(name, typeof part === "string" ? part : new Blob([part], { type: "image/jpeg" }));
  }
  return body;
}

describe("files", () => {
  let db: Db;
  let call: Call;
  beforeEach(async () => {
    db = await createTestDb();
    call = await createSignedInClient(db);
  });

  const upload = async (body: unknown) => {
    const res = await call("POST", "/api/files", { body });
    return { status: res.status, body: await res.json() };
  };
  const bytesOf = async (res: Response) => new Uint8Array(await res.arrayBuffer());

  it("returns a photo and its thumbnail exactly as uploaded", async () => {
    const everyByte = Array.from({ length: 256 }, (_, i) => i);
    const { status, body } = await upload(form({ file: jpeg(...everyByte), thumb: jpeg(7) }));
    expect(status).toBe(201);
    expect(body.url).toMatch(/^\/api\/files\/[0-9a-f-]{36}$/);

    const photo = await call("GET", body.url);
    expect(await bytesOf(photo)).toEqual(jpeg(...everyByte));
    expect(photo.headers.get("Content-Type")).toBe("image/jpeg");
    expect(photo.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(photo.headers.get("Cache-Control")).toBe("private, max-age=31536000, immutable");
    expect(await bytesOf(await call("GET", `${body.url}?size=thumb`))).toEqual(jpeg(7));
  });

  it("offers a PDF of 4 MB only as a download", async () => {
    const { body } = await upload(form({ file: pdf(4 * 1024 * 1024) }));
    const res = await call("GET", body.url);
    expect((await bytesOf(res)).length).toBe(4 * 1024 * 1024);
    expect(res.headers.get("Content-Type")).toBe("application/pdf");
    expect(res.headers.get("Content-Disposition")).toBe("attachment");
  });

  it.each([
    ["a web page posing as a photo", { file: new TextEncoder().encode("<script>"), thumb: jpeg() }, 415],
    ["an SVG", { file: new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'/>"), thumb: jpeg() }, 415],
    ["a web page posing as a thumbnail", { file: jpeg(), thumb: new TextEncoder().encode("<script>") }, 415],
    ["a photo without a thumbnail", { file: jpeg() }, 400],
    ["text instead of a file", { file: "%PDF-1.7" }, 400],
    ["nothing", {}, 400],
    ["a PDF with a thumbnail", { file: pdf(), thumb: jpeg() }, 415],
    ["a photo too large only together with its thumbnail", { file: largeJpeg(4 * 1024 * 1024 - 3), thumb: jpeg() }, 413],
    ["a file that is too large", { file: pdf(4 * 1024 * 1024 + 1) }, 413],
  ])("rejects %s and stores nothing", async (_name, parts, expected) => {
    const { status, body } = await upload(form(parts));
    expect(status).toBe(expected);
    expect(body.error.message).toEqual(expect.any(String));
    expect(await db.query("SELECT 1 FROM files")).toEqual([]);
  });

  it("rejects a request that isn't a form", async () => {
    expect((await upload({ file: "x" })).status).toBe(400);
  });

  it("rejects a huge request before reading it", async () => {
    const headers = { Origin: "https://stammbaum.test", "Content-Length": "4500001" };
    const request = new Request("https://stammbaum.test/api/files", { method: "POST", headers, body: "x" });
    await expect(storeFile(db, request)).rejects.toMatchObject({ status: 413 });
    expect(request.bodyUsed).toBe(false);
  });

  it("needs a session for uploading and for every size", async () => {
    const { body } = await upload(form({ file: jpeg(1), thumb: jpeg(2) }));
    const stranger = createTestClient(db);
    expect((await stranger("GET", body.url)).status).toBe(401);
    expect((await stranger("GET", `${body.url}?size=thumb`)).status).toBe(401);
    expect((await stranger("POST", "/api/files", { body: form({ file: pdf() }) })).status).toBe(401);
    expect(await db.query("SELECT 1 FROM files")).toHaveLength(1);
  });

  it("refuses uploads sent by another site", async () => {
    const res = await call("POST", "/api/files", { body: form({ file: pdf() }), origin: "https://evil.test" });
    expect(res.status).toBe(403);
  });

  it.each(["00000000-0000-4000-8000-000000000000", "nope", "..%2Ftree", ""])("answers 404 for the unknown file %j", async (id) => {
    expect((await call("GET", `/api/files/${id}`)).status).toBe(404);
  });
});
