import { cn } from "cn";
import { priceBarPositions, type StoredPrice } from "@/lib/alerts";
import { formatPrice } from "@/lib/format";

type Props = {
  price: StoredPrice;
  targetCents: number;
};

export function anchor(position: number): string | undefined {
  if (position < 34) return "pricebar__pt--start";
  return position > 66 ? "pricebar__pt--end" : undefined;
}

export function PriceBar({ price, targetCents }: Props) {
  const at = priceBarPositions(price, targetCents);

  return (
    <div className="pricebar">
      <div className="pricebar__line" />
      {at.lowest !== null && price.lowestCents !== null && (
        <span className={cn("pricebar__pt", anchor(at.lowest))} style={{ left: `${at.lowest}%` }}>
          Lowest ever {formatPrice(price.lowestCents)}
        </span>
      )}
      <span
        className={cn("pricebar__pt goal", anchor(at.target))}
        style={{ left: `${at.target}%`, top: -13, flexDirection: "column-reverse" }}
      >
        Your alert {formatPrice(targetCents)}
      </span>
      <span className="pricebar__pt now" style={{ left: `${at.now}%` }} aria-hidden="true" />
    </div>
  );
}
