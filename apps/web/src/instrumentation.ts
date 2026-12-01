import * as Sentry from "@sentry/nextjs";

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    // Parse env vars at server startup so a bad config fails immediately, not on first request.
    await Promise.all([
      import("@yousiverse/db/env"),
      import("@yousiverse/auth/env"),
      import("@yousiverse/integrations/env"),
    ]);
    await import("./sentry.server.config");
  }
}

/** Reports an error thrown while a page or a route was being rendered on the server. */
export const onRequestError = Sentry.captureRequestError;
