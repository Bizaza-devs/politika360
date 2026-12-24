import { defineConfig, devices } from "@playwright/test";

// End-to-end tests run against the static export (npm run build) served under /politika360.
// PORT (default 4173) lets several checkouts run their suites at the same time without sharing a server.
const port = Number(process.env.PORT ?? 4173);
export default defineConfig({
  testDir: "e2e",
  // site.spec.ts and alapok-eu.spec.ts need the fixture build; real-data.spec.ts needs a build from real pipeline output.
  testIgnore: process.env.REAL_DATA ? ["**/site.spec.ts", "**/alapok-eu.spec.ts"] : ["**/real-data.spec.ts"],
  // Generous timeout: the link-audit tests load many pages and shared CI runners can be slow.
  timeout: 60_000,
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  // A reader in Hungary; e2e/region.spec.ts sets other places.
  use: { locale: "hu-HU", timezoneId: "Europe/Budapest", baseURL: `http://localhost:${port}/politika360/`, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1360, height: 900 } } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: { command: "node e2e/serve.mjs", url: `http://localhost:${port}/politika360/`, reuseExistingServer: true },
});
