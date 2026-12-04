import { errorReports } from "./error-reports";

/** Sentry in the browser, fetched once and only where reports are sent. It is large for a page. */
let reporter: Promise<typeof import("@sentry/nextjs")> | undefined;

function loadReporter() {
  reporter ??= import("@sentry/nextjs").then((Sentry) => {
    // Session Replay and the feedback widget are left out on purpose.
    Sentry.init(errorReports);
    return Sentry;
  });
  return reporter;
}

/** Reports an error the app caught and showed something for. */
export async function reportError(error: unknown): Promise<void> {
  if (!errorReports.enabled) return;
  (await loadReporter()).captureException(error);
}

/**
 * Starts reporting errors nobody catches, once the page has settled, so it never waits for the
 * reporter. Errors from before then are kept and sent when it arrives.
 */
export function startErrorReports(): void {
  if (!errorReports.enabled) return;
  const early: unknown[] = [];
  const keepError = (event: ErrorEvent) => early.push(event.error ?? event.message);
  const keepRejection = (event: PromiseRejectionEvent) => early.push(event.reason);
  addEventListener("error", keepError);
  addEventListener("unhandledrejection", keepRejection);

  const start = async () => {
    const Sentry = await loadReporter();
    removeEventListener("error", keepError);
    removeEventListener("unhandledrejection", keepRejection);
    for (const error of early) Sentry.captureException(error);
  };
  // Safari has no requestIdleCallback.
  const whenIdle = () =>
    "requestIdleCallback" in window ? requestIdleCallback(start) : setTimeout(start, 1500);
  if (document.readyState === "complete") whenIdle();
  else addEventListener("load", whenIdle, { once: true });
}
