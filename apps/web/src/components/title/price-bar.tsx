import { cn } from "cn";
import { formatPrice } from "@/lib/format";
import { priceScale } from "./offers-prices";

function anchor(position: number): string | undefined {
  if (position < 34) return "pricebar__pt--start";
  return position > 66 ? "pricebar__pt--end" : undefined;
}

type Props = {
  nowCents: number;
  regularCents: number;
  lowestEverCents: number | null;
  targetCents: number | null;
};

export function PriceBar({ nowCents, regularCents, lowestEverCents, targetCents }: Props) {
  if (lowestEverCents === null && targetCents === null) return null;
  const marked = [lowestEverCents, targetCents, nowCents].filter((cents) => cents !== null);
  const scale = priceScale(marked, regularCents);
  if (!scale) return null;
  const at = (cents: number) => `${scale(cents)}%`;
  const point = (cents: number, kind?: string) => cn("pricebar__pt", kind, anchor(scale(cents)));

  return (
    <div className="offers__prices">
      <div className="pricebar">
        <div className="pricebar__line" />
        {lowestEverCents !== null && (
          <span className={point(lowestEverCents)} style={{ left: at(lowestEverCents) }}>
            Lowest ever {formatPrice(lowestEverCents)}
          </span>
        )}
        {targetCents !== null ? (
          <span
            className={point(targetCents, "goal pricebar__pt--above")}
            style={{ left: at(targetCents) }}
          >
            Your alert {formatPrice(targetCents)}
          </span>
        ) : (
          <span
            className={point(nowCents, "now pricebar__pt--above")}
            style={{ left: at(nowCents) }}
          >
            Now {formatPrice(nowCents)}
          </span>
        )}
      </div>
    </div>
  );
}
