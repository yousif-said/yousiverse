import { errorReports } from "./error-reports";

let reporter: Promise<typeof import("@sentry/nextjs")> | undefined;

function loadReporter() {
  reporter ??= import("@sentry/nextjs").then((Sentry) => {
    Sentry.init(errorReports);
    return Sentry;
  });
  return reporter;
}

export async function reportError(error: unknown): Promise<void> {
  if (!errorReports.enabled) return;
  (await loadReporter()).captureException(error);
}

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

  const whenIdle = () =>
    "requestIdleCallback" in window ? requestIdleCallback(start) : setTimeout(start, 1500);
  if (document.readyState === "complete") whenIdle();
  else addEventListener("load", whenIdle, { once: true });
}
