import { defineConfig, devices } from "@playwright/test";
import { serverLogPath } from "./e2e/server-log";

const baseURL = "http://localhost:3000";

export default defineConfig({
  testDir: "./e2e",
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,

  timeout: process.env.CI ? 120_000 : 30_000,
  expect: { timeout: process.env.CI ? 20_000 : 5_000 },

  workers: process.env.CI ? undefined : 2,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
  },

  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] }, testIgnore: /phone\.spec\.ts/ },
    { name: "phone", use: { ...devices["Pixel 7"] }, testMatch: /phone\.spec\.ts/ },
  ],
  webServer: {
    command: `bun run dev 2>&1 | tee "${serverLogPath}"`,
    url: baseURL,
    reuseExistingServer: false,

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

      ADMIN_EMAILS: "e2e-reviewer@example.com",
    },
    timeout: 120_000,
  },
});
