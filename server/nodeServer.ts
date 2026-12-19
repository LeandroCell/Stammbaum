import { createServer, type IncomingMessage, type RequestListener, type Server, type ServerResponse } from "node:http";
import { Readable } from "node:stream";
import { createApp } from "./app.js";
import type { Db } from "./db.js";

// Runs the production app on plain Node for development and browser tests,
// so neither needs a Vercel account. Everyone counts as signed in here.
export function startLocalServer(db: Db, serveFrontend: RequestListener, port = 0): Promise<Server> {
  const app = createApp({ db, authenticate: async () => ({ id: "local", name: "lokal" }) });
  const server = createServer((req, res) => {
    if (req.url?.startsWith("/api/")) void respond(app, req, res);
    else serveFrontend(req, res);
  });
  // Loopback only: this server has no login.
  return new Promise((resolve) => server.listen(port, "127.0.0.1", () => resolve(server)));
}

async function respond(app: (request: Request) => Promise<Response>, req: IncomingMessage, res: ServerResponse) {
  const hasBody = req.method !== "GET" && req.method !== "HEAD";
  const response = await app(
    new Request(`http://${req.headers.host}${req.url}`, {
      method: req.method,
      headers: req.headers as Record<string, string>,
      body: hasBody ? (Readable.toWeb(req) as ReadableStream) : undefined,
      duplex: "half",
    } as RequestInit)
  );
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
}
