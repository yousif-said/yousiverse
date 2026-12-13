import { testDatabaseUrl } from "@yousiverse/db/testing";
import { defineConfig } from "vitest/config";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is not set. Copy .env.example to .env at the repo root.");
}

process.env.DATABASE_URL = testDatabaseUrl(process.env.DATABASE_URL);

export default defineConfig({
  test: {
    env: {
      PROVIDER_FIXTURES: "true",
      TMDB_API_TOKEN: "test-token",
      IGDB_CLIENT_ID: "test-id",
      IGDB_CLIENT_SECRET: "test-secret",
      WATCHMODE_API_KEY: "test-key",
      ITAD_API_KEY: "test-key",
      STEAM_API_KEY: "test-key",
      TRAKT_CLIENT_ID: "test-id",
      RESEND_API_KEY: "test-key",
      EMAIL_FROM: "Yousiverse <test@yousiverse.test>",
      ADMIN_EMAILS: "reviewer@example.com, Second.Reviewer@example.com",

      BLOB_READ_WRITE_TOKEN: "vercel_blob_rw_test",
    },
    globalSetup: "./test/global-setup.ts",
    fileParallelism: false,
  },
});
