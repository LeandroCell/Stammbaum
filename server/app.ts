import type { StoredTree } from "../src/data/types.js";
import type { Db } from "./db.js";
import { logBrowserError, logError } from "./errorLog.js";
import { sendFile, storeFile } from "./files.js";
import { HttpError, json, readJson } from "./http.js";
import { createSessions, type Session, verifyWithLimit } from "./session.js";
import { deleteSnapshots, listSnapshots, loadTree, restoreSnapshot, saveTree } from "./tree.js";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH, setPassword } from "./users.js";

interface AppOptions {
  db: Db;
  // Only the local http server turns this off.
  secureCookies?: boolean;
}

interface Context {
  request: Request;
  db: Db;
  sessions: ReturnType<typeof createSessions>;
}

// Every route needs a session unless it is listed as public.
type Route =
  | { isPublic: true; handle: (context: Context) => Promise<Response> }
  | { isPublic?: false; handle: (context: Context, session: Session) => Promise<Response> };

const routes: Record<string, Record<string, Route>> = {
  "/api/health": {
    GET: {
      isPublic: true,
      handle: async ({ db }) => {
        await db.query("SELECT 1");
        return json(200, { ok: true });
      },
    },
  },
  "/api/session": {
    POST: {
      isPublic: true,
      handle: async ({ request, db, sessions }) => {
        const { name, password } = await readStrings(request, "name", "password");
        const user = await verifyWithLimit(db, request, name, password);
        if (!user) throw new HttpError(401, "WRONG_CREDENTIALS", "Name oder Passwort ist falsch.");
        return json(200, { name: user.name }, { "Set-Cookie": await sessions.open(user) });
      },
    },
    DELETE: {
      handle: async ({ sessions }, session) => {
        await sessions.close(session);
        return json(
          200,
          { ok: true },
          // Browsers keep photos for good, but not beyond signing out.
          { "Set-Cookie": sessions.clearedCookie, "Clear-Site-Data": '"cache"' }
        );
      },
    },
  },
  "/api/password": {
    PUT: {
      handle: async ({ request, db }, { user, tokenHash }) => {
        const { currentPassword, newPassword } = await readStrings(request, "currentPassword", "newPassword");
        if (newPassword.length < MIN_PASSWORD_LENGTH) {
          throw new HttpError(
            422,
            "PASSWORD_TOO_SHORT",
            `Das neue Passwort braucht mindestens ${MIN_PASSWORD_LENGTH} Zeichen.`
          );
        }
        // 422, not 401: the session is fine, and 401 would show the sign-in page.
        if (!(await verifyWithLimit(db, request, user.name, currentPassword))) {
          throw new HttpError(422, "WRONG_PASSWORD", "Das aktuelle Passwort ist falsch.");
        }
        await setPassword(db, user.name, newPassword, tokenHash);
        return json(200, { ok: true });
      },
    },
  },
  "/api/files": {
    POST: { handle: ({ request, db }) => storeFile(db, request) },
  },
  "/api/files/:id": {
    GET: { handle: ({ request, db }) => sendFile(db, request) },
  },
  "/api/tree": {
    GET: { handle: async ({ db }) => json(200, await loadTree(db)) },
    PUT: {
      handle: async ({ request, db }, { user }) => {
        const result = await saveTree(db, user.name, await readJson(request));
        return result.status === "saved" ? json(200, { revision: result.revision }) : conflict(result.current);
      },
    },
  },
  "/api/snapshots": {
    GET: { handle: async ({ db }) => json(200, await listSnapshots(db)) },
    DELETE: {
      handle: async ({ db }) => {
        await deleteSnapshots(db);
        return json(200, { ok: true });
      },
    },
  },
  // Crashes in the browser, which nobody would hear of otherwise.
  "/api/errors": {
    POST: {
      handle: async ({ request, db }) => {
        await logBrowserError(db, await readJson(request));
        return json(200, { ok: true });
      },
    },
  },
  "/api/restorations": {
    POST: {
      handle: async ({ request, db }, { user }) => {
        const { status, current } = await restoreSnapshot(db, user.name, await readJson(request));
        return status === "restored" ? json(200, current) : conflict(current);
      },
    },
  },
};

function conflict(current: StoredTree): Response {
  return json(409, {
    error: { code: "CONFLICT", message: "Der Stammbaum wurde inzwischen geändert." },
    current,
  });
}

export const publicRoutes = Object.entries(routes).flatMap(([path, methods]) =>
  Object.keys(methods).flatMap((method) => (methods[method].isPublic ? [`${method} ${path}`] : []))
);

export function createApp({ db, secureCookies = true }: AppOptions): (request: Request) => Promise<Response> {
  const context = { db, sessions: createSessions(db, secureCookies) };

  return async (request) => {
    const path = new URL(request.url).pathname.replace(/^\/api\/files\/.*/, "/api/files/:id");
    try {
      assertSameOrigin(request);
      const methods = routes[path];
      const route = methods?.[request.method];
      if (route?.isPublic) return await route.handle({ ...context, request });

      // Checked before 404 and 405, so nobody can map the routes from outside.
      const session = await context.sessions.find(request);
      if (!session) throw new HttpError(401, "UNAUTHENTICATED", "Nicht angemeldet.");
      if (!methods) throw new HttpError(404, "NOT_FOUND", "Nicht gefunden.");
      if (!route) throw new HttpError(405, "METHOD_NOT_ALLOWED", "Methode nicht erlaubt.");
      return await route.handle({ ...context, request }, session);
    } catch (err) {
      if (err instanceof HttpError) {
        return json(err.status, { error: { code: err.code, message: err.message } });
      }
      const requestId = crypto.randomUUID();
      // Anyone can make up an address, so only known ones are logged.
      const place = routes[path]?.[request.method] ? `${request.method} ${path}` : undefined;
      const { name, code } = (err ?? {}) as { name?: unknown; code?: unknown };
      await logError(db, { source: "server", requestId, place, name, code });
      return json(500, {
        error: { code: "INTERNAL", message: `Interner Fehler (Vorgang ${requestId}).` },
      });
    }
  };
}

// Browsers always send Origin with changes, and pages can't forge it. This
// backs up the SameSite cookie against requests from other sites.
function assertSameOrigin(request: Request): void {
  if (request.method === "GET" || request.method === "HEAD") return;
  const host = request.headers.get("Host") ?? new URL(request.url).host;
  const origin = request.headers.get("Origin");
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== host) {
    throw new HttpError(403, "WRONG_ORIGIN", "Die Anfrage kommt von einer fremden Seite.");
  }
}

async function readStrings<K extends string>(request: Request, ...keys: K[]): Promise<Record<K, string>> {
  const body = ((await readJson(request)) ?? {}) as Record<K, unknown>;
  for (const key of keys) {
    const value = body[key];
    if (typeof value !== "string" || value.length > MAX_PASSWORD_LENGTH) {
      throw new HttpError(400, "INVALID_REQUEST", "Die Anfrage ist unvollständig oder zu lang.");
    }
  }
  return body as Record<K, string>;
}
