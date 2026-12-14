import { cn } from "cn";
import { anchor } from "@/components/alerts/price-bar";
import { formatPrice } from "@/lib/format";
import { priceScale } from "./offers-prices";

type Props = {
  nowCents: number;
  regularCents: number;
  lowestEverCents: number | null;
  targetCents: number | null;
};

const ABOVE_THE_LINE = { top: -13, flexDirection: "column-reverse" } as const;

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
            className={point(targetCents, "goal")}
            style={{ left: at(targetCents), ...ABOVE_THE_LINE }}
          >
            Your alert {formatPrice(targetCents)}
          </span>
        ) : (
          <span
            className={point(nowCents, "now")}
            style={{ left: at(nowCents), ...ABOVE_THE_LINE }}
          >
            Now {formatPrice(nowCents)}
          </span>
        )}
      </div>
    </div>
  );
}
