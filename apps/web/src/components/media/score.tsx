import { cn } from "cn";
import type { CSSProperties } from "react";
import { formatRating } from "@/lib/format";

export function Meter({ value, className }: { value: number; className?: string }) {
  return (
    <i
      className={cn("meter", className)}
      aria-hidden="true"
      style={{ "--v": Math.min(100, Math.max(0, value)) } as CSSProperties}
    />
  );
}

type ScoreProps = {
  value: number | null | undefined;
  large?: boolean;
};

export function Score({ value, large }: ScoreProps) {
  if (value == null) return null;
  return (
    <span className={cn("score score--mine", large && "score--lg")} title="Your rating">
      <Meter value={(value / 40) * 100} />
      <span className="sr-only">Your rating: </span>
      {formatRating(value)}
    </span>
  );
}

export function Average({
  value,
  large,
  of,
}: ScoreProps & {
  of?: string;
}) {
  if (value == null) return null;
  return (
    <span
      className={cn("score score--all", large && "score--lg")}
      title={of ?? "Everyone's average"}
    >
      <Meter value={(value / 40) * 100} />
      <span className="sr-only">{of ?? "Average rating"}: </span>
      {(value / 4).toFixed(1)}
    </span>
  );
}
