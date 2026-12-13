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

/** A creator's trade and what they are known for, for the line under their name: "Director · Dune, Arrival". */
export function creatorLine(person: { knownFor: string | null; titles: string[] }): string {
  return [tradeOf(person.knownFor) ?? "Creator", person.titles.slice(0, 2).join(", ")]
    .filter(Boolean)
    .join(" · ");
}

export function personPath(id: string): string {
  return `/creators/person/${encodeURIComponent(id)}`;
}

export function authorPath(name: string): string {
  return `/creators/author/${encodeURIComponent(name)}`;
}
