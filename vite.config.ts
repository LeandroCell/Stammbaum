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

export default defineConfig({
  plugins: [react(), tailwindcss(), applyThemeBeforeFirstPaint],
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}", "server/**/*.test.ts"],
    setupFiles: ["./src/test/setup.ts"],
    globals: true,
    // Beside the browser tests, starting the test database can take 15 seconds.
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
