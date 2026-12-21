import { MAX_RATING } from "@yousiverse/api/words";

export function ratingAt(position: number, trackWidth: number): number {
  if (trackWidth <= 0) return 0;
  const share = Math.min(1, Math.max(0, position / trackWidth));
  return Math.round(share * MAX_RATING);
}

export function nudged(rating: number, by: number): number {
  return Math.min(MAX_RATING, Math.max(0, rating + by));
}
