import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  // More would run into timeouts, because npm run check does everything at once.
  workers: process.env.CI ? undefined : 4,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { trace: "retain-on-failure", actionTimeout: 8_000 },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "handy", use: { ...devices["Pixel 7"], viewport: { width: 360, height: 780 } } },
    { name: "safari", use: { ...devices["Desktop Safari"] } },
  ],
});
