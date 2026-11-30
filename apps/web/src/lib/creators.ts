/** What someone is mostly known for doing, as TMDB names the line of work, in one word. */
const TRADES: Record<string, string> = {
  Directing: "Director",
  Acting: "Actor",
  Writing: "Writer",
  Production: "Producer",
  Creator: "Creator",
};

/** "Director", or null for a line of work the app has no word for. */
export function tradeOf(knownFor: string | null): string | null {
  return knownFor ? (TRADES[knownFor] ?? null) : null;
}

export function personPath(id: string): string {
  return `/creators/person/${encodeURIComponent(id)}`;
}

export function authorPath(name: string): string {
  return `/creators/author/${encodeURIComponent(name)}`;
}
