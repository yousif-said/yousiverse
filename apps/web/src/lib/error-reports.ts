import type { BrowserOptions } from "@sentry/nextjs";
// The browser loads this file on every page: Zod Mini validates the same way at a fraction of the size.
import * as z from "zod/mini";

/**
 * Where error reports go. A public value by nature: the browser needs it to send a report. Left
 * unset (on a developer's machine, in tests, in CI) nothing is reported anywhere.
 */
const dsn = z.optional(z.url()).parse(process.env.NEXT_PUBLIC_SENTRY_DSN || undefined);

/**
 * How Sentry is set up, in the browser and on the server alike: errors only, with nothing that
 * says who hit them. No session recordings, no performance traces, and none of the request's
 * cookies, headers, bodies, or address parameters, any of which could carry something personal.
 */
export const errorReports = {
  dsn,
  enabled: Boolean(dsn),
  // "production" for the live site and "preview" for a pull request's deploy.
  environment: process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.NODE_ENV,
  tracesSampleRate: 0,
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: false,
    httpBodies: [],
    urlQueryParams: false,
    databaseQueryData: false,
    stackFrameVariables: false,
  },
} satisfies BrowserOptions;

/**
 * Whether a failed API call is worth a report. A refusal the API meant (not signed in, not
 * found, a bad input, a limit reached) is the app working; only an error nobody planned for is
 * a fault to fix.
 */
export function isFault(code: string): boolean {
  return code === "INTERNAL_SERVER_ERROR";
}
