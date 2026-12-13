export type CreatorKind = "person" | "author";

/** What someone is mostly known for doing, as their provider names the line of work, in one word. */
const TRADES: Record<string, string> = {
  Directing: "Director",
  Acting: "Actor",
  Writing: "Writer",
  Production: "Producer",
  Creator: "Creator",
  Author: "Author",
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

export function creatorPath(kind: CreatorKind, id: string): string {
  return `/creators/${kind}/${encodeURIComponent(id)}`;
}

export function personPath(id: string): string {
  return creatorPath("person", id);
}

/** An author's page, by their Open Library key; an address that names them leads to it. */
export function authorPath(keyOrName: string): string {
  return creatorPath("author", keyOrName);
}

export const AUTHOR_KEY = /^OL\d{1,12}A$/;

/** The lines of work a creator's titles can be narrowed to, in the order they are offered. */
export const ROLES = [
  { slug: "directing", label: "Directing" },
  { slug: "writing", label: "Writing" },
  { slug: "acting", label: "Acting" },
  { slug: "producing", label: "Producing" },
] as const;
export type Role = (typeof ROLES)[number]["slug"];

/** Which line of work a credit is: "as Neo" is acting, "Screenplay" is writing. */
export function lineOfWork(role: string): Role {
  if (role === "Cast" || role.startsWith("as ")) return "acting";
  if (role === "Director") return "directing";
  if (role.endsWith("Producer")) return "producing";
  return "writing";
}

/** What someone did on a title, as its page names it. */
export const JOB_LABELS = {
  creator: "Creator",
  director: "Director",
  writer: "Writer",
  producer: "Producer",
  cast: "Cast",
  author: "Author",
} as const;
