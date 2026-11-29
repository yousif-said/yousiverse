import { defineConfig, devices } from "@playwright/test";
import { serverLogPath } from "./e2e/server-log";

const baseURL = "http://localhost:3000";

export default defineConfig({
  testDir: "./e2e",
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  // CI machines are several times slower than a laptop, and a test that signs in two or three
  // people needs more than the default 30 seconds there. The limits stay short locally, where
  // a slow test is a signal.
  timeout: process.env.CI ? 120_000 : 30_000,
  expect: { timeout: process.env.CI ? 20_000 : 5_000 },
  // Every test shares one dev server, which renders a page at a time. More than two browsers
  // only queue behind each other: on a laptop four made the run slower and timed tests out.
  workers: process.env.CI ? undefined : 2,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
  },
  // Everything runs at desktop width. `phone.spec.ts` alone runs at phone width, where what
  // differs is how places are reached and whether pages fit.
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] }, testIgnore: /phone\.spec\.ts/ },
    { name: "phone", use: { ...devices["Pixel 7"] }, testMatch: /phone\.spec\.ts/ },
  ],
  webServer: {
    // A fresh dev server every run: the sign-in test reads the magic link from its output.
    command: `bun run dev 2>&1 | tee "${serverLogPath}"`,
    url: baseURL,
    reuseExistingServer: false,
    // Provider calls are answered from recorded responses, so tests need no API keys.
    env: {
      PROVIDER_FIXTURES: "true",
      TMDB_API_TOKEN: "e2e-token",
      IGDB_CLIENT_ID: "e2e-id",
      IGDB_CLIENT_SECRET: "e2e-secret",
      WATCHMODE_API_KEY: "e2e-key",
      ITAD_API_KEY: "e2e-key",
      STEAM_API_KEY: "e2e-key",
      TRAKT_CLIENT_ID: "e2e-id",
      RESEND_API_KEY: "e2e-key",
      EMAIL_FROM: "Yousiverse <e2e@yousiverse.test>",
      // The one account that may review franchise links in tests.
      ADMIN_EMAILS: "e2e-reviewer@example.com",
    },
    timeout: 120_000,
  },
});
