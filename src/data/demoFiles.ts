import bakery from "./demo/bakery.svg?inline";
import harbour from "./demo/harbour.svg?inline";
import lighthouse from "./demo/lighthouse.svg?inline";
import ship from "./demo/ship.svg?inline";

// Drawn for this demo. Inline, because Vite would copy separate files into the
// private build, too.
export const demoFiles: Record<string, string> = {
  "/api/files/00000000-0000-4000-8000-000000000001": ship,
  "/api/files/00000000-0000-4000-8000-000000000002": bakery,
  "/api/files/00000000-0000-4000-8000-000000000003": lighthouse,
  "/api/files/00000000-0000-4000-8000-000000000004": harbour,
};
