import type { RouterOutputs } from "@yousiverse/api";
import { formatPrice } from "./format";

export type TitleAlerts = RouterOutputs["alerts"]["forTitle"];
export type Alert = TitleAlerts["alerts"][number];
export type AlertKind = Alert["kind"];

export type MyAlert = RouterOutputs["alerts"]["mine"]["alerts"][number];

export type StoredPrice = NonNullable<MyAlert["price"]>;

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

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

export function priceBarPositions(price: StoredPrice, targetCents: number) {
  const start = Math.min(price.lowestCents ?? targetCents, targetCents) * 0.9;
  const span = Math.max(1, Math.max(price.regularCents, price.nowCents) - start);
  const at = (cents: number) => clamp(((cents - start) / span) * 100, 4, 96);
  return {
    now: at(price.nowCents),
    target: at(targetCents),
    lowest: price.lowestCents === null ? null : at(price.lowestCents),
  };
}

export function parseDollars(text: string): number | null {
  const match = /^\$?\s*(\d{1,4})(?:\.(\d{1,2}))?$/.exec(text.trim());
  if (!match) return null;
  const cents = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return cents > 0 ? cents : null;
}

export function sentenceCase(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
