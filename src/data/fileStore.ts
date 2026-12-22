import { callApi, toError } from "./api";
import type { Upload } from "./prepareUpload";

// Where uploaded files live. The tree only holds the address `save` returns.
export interface FileStore {
  // Rejects with a message for the user.
  save(upload: Upload): Promise<string>;
  // What to load for an address in the tree. Links to other sites stay as they are.
  srcOf(url: string, size?: "thumb"): string;
}

export function createHttpFileStore(): FileStore {
  return {
    async save({ file, thumb }) {
      const form = new FormData();
      form.set("file", file);
      if (thumb) form.set("thumb", thumb);
      const res = await callApi("POST", "/api/files", form);
      if (!res.ok) throw await toError(res);
      return ((await res.json()) as { url: string }).url;
    },
    srcOf: (url, size) => (size && url.startsWith("/api/files/") ? `${url}?size=${size}` : url),
  };
}

// Keeps files until the page is closed. Used by the public demo.
export function createMemoryFileStore(initial: Record<string, string> = {}): FileStore {
  const files = new Map(Object.entries(initial).map(([url, src]) => [url, { full: src, thumb: src }]));
  return {
    async save({ file, thumb }) {
      const url = `/api/files/${crypto.randomUUID()}`;
      const full = URL.createObjectURL(file);
      files.set(url, { full, thumb: thumb ? URL.createObjectURL(thumb) : full });
      return url;
    },
    srcOf: (url, size) => files.get(url)?.[size ?? "full"] ?? url,
  };
}
