import type { Db } from "./db.js";
import { HttpError, json, readJson } from "./http.js";
import { loadTree, saveTree } from "./tree.js";

export interface User {
  id: string;
  name: string;
}

export interface AppDeps {
  db: Db;
  authenticate: (request: Request) => Promise<User | null>;
}

interface Route {
  // Every route needs a session unless it says otherwise.
  isPublic?: boolean;
  handle: (request: Request, deps: AppDeps) => Promise<Response>;
}

const routes: Record<string, Record<string, Route>> = {
  "/api/health": {
    GET: {
      isPublic: true,
      handle: async (_request, { db }) => {
        await db.query("SELECT 1");
        return json(200, { ok: true });
      },
    },
  },
  "/api/tree": {
    GET: { handle: async (_request, { db }) => json(200, await loadTree(db)) },
    PUT: {
      handle: async (request, { db }) => {
        const result = await saveTree(db, await readJson(request));
        if (result.status === "saved") return json(200, { revision: result.revision });
        return json(409, {
          error: { code: "CONFLICT", message: "Der Stammbaum wurde inzwischen geändert." },
          current: result.current,
        });
      },
    },
  },
};

export function createApp(deps: AppDeps): (request: Request) => Promise<Response> {
  return async (request) => {
    const path = new URL(request.url).pathname;
    try {
      const methods = routes[path];
      const route = methods?.[request.method];
      // Checked before 404 and 405, so nobody can map the routes from outside.
      if (!route?.isPublic && !(await deps.authenticate(request))) {
        throw new HttpError(401, "UNAUTHENTICATED", "Nicht angemeldet.");
      }
      if (!methods) throw new HttpError(404, "NOT_FOUND", "Nicht gefunden.");
      if (!route) throw new HttpError(405, "METHOD_NOT_ALLOWED", "Methode nicht erlaubt.");
      return await route.handle(request, deps);
    } catch (err) {
      if (err instanceof HttpError) {
        return json(err.status, { error: { code: err.code, message: err.message } });
      }
      const requestId = crypto.randomUUID();
      // Database messages can quote family data, so only the error's kind is logged.
      const { name, code } = err as { name?: string; code?: string };
      console.error(JSON.stringify({ requestId, method: request.method, path, name, code }));
      return json(500, {
        error: { code: "INTERNAL", message: `Interner Fehler (Vorgang ${requestId}).` },
      });
    }
  };
}
