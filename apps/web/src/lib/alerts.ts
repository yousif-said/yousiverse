import type { RouterOutputs } from "@yousiverse/api";
import { formatPrice } from "./format";

export type TitleAlerts = RouterOutputs["alerts"]["forTitle"];
export type Alert = TitleAlerts["alerts"][number];
export type AlertKind = Alert["kind"];
export type MyAlert = RouterOutputs["alerts"]["mine"]["alerts"][number];

export function alertCondition(kind: AlertKind, targetCents: number | null): string {
  switch (kind) {
    case "on_my_subscriptions":
      return "it is on one of your subscriptions";
    case "streamable":
      return "it can be streamed";
    case "price_at_most":
      return targetCents === null
        ? "its price drops"
        : `it costs ${formatPrice(targetCents)} or less`;
  }
}

export function removeAlertLabel(
  title: string,
  kind: AlertKind,
  targetCents: number | null,
): string {
  return `Remove the alert on ${title} for when ${alertCondition(kind, targetCents)}`;
}

export function parseDollars(text: string): number | null {
  const match = /^\$?\s*(\d{1,4})(?:\.(\d{1,2}))?$/.exec(text.trim());
  if (!match) return null;
  const cents = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return cents > 0 ? cents : null;
}

/** An alert's outcome as a card says it: "On Netflix", "$9.99 at Steam". */
export function shortOutcome(outcome: string): string {
  const said = outcome.replace(/^now /, "");
  return said.charAt(0).toUpperCase() + said.slice(1);
}

/** What to call alerts that came through: a price that dropped is not something newly available. */
export function cameThroughHeading(alerts: { kind: AlertKind }[]): string {
  const drops = alerts.filter((alert) => alert.kind === "price_at_most").length;
  if (drops === 0) return "Available now";
  return drops === alerts.length ? "Price drops" : "Available now and price drops";
}
