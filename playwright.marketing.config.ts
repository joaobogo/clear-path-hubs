import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

/**
 * Marketing visual checks (/savings, /how-it-works) against a running dev or
 * preview server. No global setup and no database seeding: these pages are
 * public and read only config.
 *
 *   npx vite dev --port 5173 --host 127.0.0.1
 *   npx playwright test -c playwright.marketing.config.ts
 *
 * MARKETING_BASE_URL points it elsewhere; SAVINGS_SHOTS_DIR keeps the
 * screenshots (default: the test output folder).
 */
const SANDBOX_CHROMIUM = "/opt/ms-playwright/chromium-1194/chrome-linux/chrome";
const executablePath =
  process.env["E2E_CHROMIUM_PATH"] ?? (existsSync(SANDBOX_CHROMIUM) ? SANDBOX_CHROMIUM : undefined);

export default defineConfig({
  testDir: "./tests/e2e-marketing",
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: process.env["MARKETING_BASE_URL"] ?? "http://127.0.0.1:5173",
    trace: "off",
    screenshot: "only-on-failure",
    actionTimeout: 20_000,
    navigationTimeout: 60_000,
    ...devices["Desktop Chrome"],
    launchOptions: { executablePath },
  },
});
