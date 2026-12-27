import { errorReports } from "./error-reports";

let reporter: Promise<typeof import("./error-client")> | undefined;

function loadReporter() {
  reporter ??= import("./error-client").then((client) => {
    client.startClient();
    return client;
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
    const { captureException } = await loadReporter();
    removeEventListener("error", keepError);
    removeEventListener("unhandledrejection", keepRejection);
    for (const error of early) captureException(error);
  };
  const whenIdle = () =>
    "requestIdleCallback" in window ? requestIdleCallback(start) : setTimeout(start, 1500);
  if (document.readyState === "complete") whenIdle();
  else addEventListener("load", whenIdle, { once: true });
}
