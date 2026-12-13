import { defineConfig } from "vitest/config";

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
    },
  },
});
