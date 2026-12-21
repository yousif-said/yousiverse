export function suggestedTarget(bestCents: number): number | null {
  const target = Math.round((bestCents * 0.8) / 100) * 100 - 1;
  return target >= 1 && target < bestCents ? target : null;
}

export function priceScale(
  markedCents: number[],
  regularCents: number,
): ((cents: number) => number) | null {
  if (markedCents.length === 0) return null;
  const floor = Math.min(...markedCents) * 0.9;
  const span = regularCents - floor;
  if (span <= 0) return null;
  return (cents) => Math.min(96, Math.max(4, ((cents - floor) / span) * 100));
}
