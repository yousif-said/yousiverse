export const MAX_RATING = 40;

const KEY_STEPS: Record<string, number> = {
  ArrowRight: 1,
  ArrowUp: 1,
  ArrowLeft: -1,
  ArrowDown: -1,
  PageUp: 4,
  PageDown: -4,
};

const clamp = (rating: number) => Math.min(MAX_RATING, Math.max(0, rating));

export function ratingAlong(fraction: number): number {
  return clamp(Math.round(fraction * MAX_RATING));
}

export function ratingAfterKey(key: string, current: number | null): number | null {
  if (key === "Home") return 0;
  if (key === "End") return MAX_RATING;
  const step = KEY_STEPS[key];
  return step === undefined ? null : clamp((current ?? MAX_RATING / 2) + step);
}
