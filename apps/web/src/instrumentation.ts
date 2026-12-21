import * as Sentry from "@sentry/nextjs";

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await Promise.all([
      import("@yousiverse/db/env"),
      import("@yousiverse/auth/env"),
      import("@yousiverse/integrations/env"),
    ]);
    await import("./sentry.server.config");
  }
}

export const onRequestError = Sentry.captureRequestError;
