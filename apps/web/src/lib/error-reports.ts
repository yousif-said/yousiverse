import type { BrowserOptions } from "@sentry/nextjs";

import * as z from "zod/mini";

const dsn = z.optional(z.url()).parse(process.env.NEXT_PUBLIC_SENTRY_DSN || undefined);

export const errorReports = {
  dsn,
  enabled: Boolean(dsn),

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

export function isFault(code: string): boolean {
  return code === "INTERNAL_SERVER_ERROR";
}
