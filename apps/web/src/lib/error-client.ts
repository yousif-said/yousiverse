import {
  BrowserClient,
  browserApiErrorsIntegration,
  captureException,
  dedupeIntegration,
  defaultStackParser,
  eventFiltersIntegration,
  functionToStringIntegration,
  getCurrentScope,
  globalHandlersIntegration,
  httpContextIntegration,
  linkedErrorsIntegration,
  makeFetchTransport,
} from "@sentry/nextjs";
import { errorReports } from "./error-reports";

export { captureException };

// Built by hand rather than with Sentry's own `init`, which brings the code for tracing and replay with it.
export function startClient(): void {
  const client = new BrowserClient({
    ...errorReports,
    release: process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA,
    stackParser: defaultStackParser,
    transport: makeFetchTransport,
    integrations: [
      eventFiltersIntegration(),
      functionToStringIntegration(),
      browserApiErrorsIntegration(),
      globalHandlersIntegration(),
      linkedErrorsIntegration(),
      dedupeIntegration(),
      httpContextIntegration(),
    ],
    beforeSend: (event) => (event.exception?.values?.[0]?.value === "NEXT_REDIRECT" ? null : event),
  });
  getCurrentScope().setClient(client);
  client.init();
}
