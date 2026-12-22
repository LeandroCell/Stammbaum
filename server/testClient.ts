import { createApp } from "./app.js";
import type { Db } from "./db.js";
import { createSessions } from "./session.js";
import type { User } from "./users.js";

interface Options {
  body?: unknown;
  cookie?: string;
  network?: string;
  origin?: string | null;
}

export type Call = (method: string, path: string, options?: Options) => Promise<Response>;

// Talks to the app the way a browser on https://stammbaum.test would.
export function createTestClient(db: Db): Call {
  const app = createApp({ db });
  return (method, path, { body, cookie, network = "203.0.113.1", origin = "https://stammbaum.test" } = {}) => {
    const headers = new Headers({ "X-Forwarded-For": network });
    // A form brings its own content type.
    if (!(body instanceof FormData)) headers.set("Content-Type", "application/json");
    if (cookie) headers.set("Cookie", cookie);
    if (origin !== null) headers.set("Origin", origin);
    const content = typeof body === "string" || body instanceof FormData ? body : JSON.stringify(body);
    return app(new Request(`https://stammbaum.test${path}`, { method, headers, body: content }));
  };
}

// A signed-in client without the deliberately slow password hashing.
export async function createSignedInClient(db: Db, name = "Test"): Promise<Call> {
  const [user] = await db.query<User>(
    "INSERT INTO users (name, password_hash) VALUES ($1, '') RETURNING id, name, access_version AS \"accessVersion\"",
    [name]
  );
  const cookie = cookieOf(await createSessions(db, true).open(user));
  const call = createTestClient(db);
  return (method, path, options) => call(method, path, { cookie, ...options });
}

export function cookieOf(setCookie: string | null): string {
  return setCookie!.split(";")[0];
}
