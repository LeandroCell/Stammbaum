import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { extname, join } from "node:path";

const TYPES: Record<string, string> = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
};

// Serves the built demo the way GitHub Pages does: nothing but files, below the
// name of the repository. For the browser tests and the screenshots.
export async function serveDemo(): Promise<{ url: string; close: () => void }> {
  const server = createServer(async (req, res) => {
    const { pathname } = new URL(req.url!, "http://localhost");
    const [, folder, name = ""] = pathname.match(/^\/(Stammbaum)\/(.*)$/) ?? [];
    const file = folder && (await readFile(join("dist-demo", name || "index.html")).catch(() => null));
    res.writeHead(file ? 200 : 404, { "Content-Type": TYPES[extname(name || "index.html")] ?? "text/plain" });
    res.end(file || undefined);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/Stammbaum/`,
    close: () => {
      server.closeAllConnections();
      server.close();
    },
  };
}
