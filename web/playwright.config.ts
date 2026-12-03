import { defineConfig, devices } from "@playwright/test";

// End-to-end tests run against the static export (npm run build) served under /politika360.
export default defineConfig({
  testDir: "e2e",
  // Generous timeout: the link-audit tests load many pages and shared CI runners can be slow.
  timeout: 60_000,
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: { baseURL: "http://localhost:4173/politika360/", trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1360, height: 900 } } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: { command: "node e2e/serve.mjs", url: "http://localhost:4173/politika360/", reuseExistingServer: true },
});
