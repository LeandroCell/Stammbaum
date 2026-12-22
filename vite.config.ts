import { defineConfig } from "vitest/config";
import type { Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Vite drops this attribute. Without it, a page in the colours someone chose
// would first flash in those of their system.
const applyThemeBeforeFirstPaint: Plugin = {
  name: "apply-theme-before-first-paint",
  transformIndexHtml: {
    order: "post",
    handler: (html) => html.replace('<script type="module" crossorigin', '$& blocking="render"'),
  },
};

// GitHub Pages can't send security headers, so the demo's rules stand in the
// page. They forbid every connection, whatever the code might try.
const DEMO_RULES =
  "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'none'; form-action 'none'; base-uri 'none'";

const markAsDemo: Plugin = {
  name: "mark-as-demo",
  apply: "build",
  transformIndexHtml: (html) => ({
    html: html.replace("<title>Stammbaum</title>", "<title>Stammbaum – Demo</title>"),
    tags: [
      {
        tag: "meta",
        attrs: { "http-equiv": "Content-Security-Policy", content: DEMO_RULES },
        injectTo: "head-prepend",
      },
    ],
  }),
};

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), applyThemeBeforeFirstPaint, mode === "demo" && markAsDemo],
  // GitHub Pages serves the demo below the name of the repository.
  base: mode === "demo" ? "./" : "/",
  build: {
    // The libraries' licenses ask for their text to come along.
    license: { fileName: "lizenzen.md" },
    // In the demo, the helper for older browsers would bring a fetch() along.
    ...(mode === "demo" && { outDir: "dist-demo", modulePreload: { polyfill: false } }),
  },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}", "server/**/*.test.ts"],
    setupFiles: ["./src/test/setup.ts"],
    globals: true,
    // Beside the browser tests, starting the test database can take 15 seconds.
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
}));
