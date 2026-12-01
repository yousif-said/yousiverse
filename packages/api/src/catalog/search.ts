import type { MediaType } from "@yousiverse/db/schema";
import type { CatalogPerson, CatalogSearchResult } from "@yousiverse/integrations/catalog";
import * as igdb from "@yousiverse/integrations/igdb";
import * as openLibrary from "@yousiverse/integrations/open-library";
import * as tmdb from "@yousiverse/integrations/tmdb";
import { remembered } from "../shared-cache";

type Found = { titles: CatalogSearchResult[]; people: CatalogPerson[] };
type SearchProvider = { types: MediaType[]; search: (query: string) => Promise<Found> };

export const searchProviders: SearchProvider[] = [
  { types: ["movie", "tv"], search: (query) => tmdb.searchAll(query) },
  { types: ["game"], search: async (query) => ({ titles: await igdb.search(query), people: [] }) },
  {
    types: ["book"],
    search: async (query) => ({ titles: await openLibrary.search(query), people: [] }),
  },
];

const KEPT_FOR_MS = 5 * 60 * 1000;
const MOST_KEPT = 300;
const answers = new Map<string, { at: number; found: Promise<Found> }>();

/**
 * Asks a provider, unless the same question was asked in the last few minutes, in which case
 * the answer it gave then is used. One search of the site asks about movies and about shows
 * separately, and both are the same request to TMDB; typing in the palette repeats itself too.
 * Kept in this server's memory, and in the shared cache when there is one so other servers
 * reuse it too. A failed answer is not kept at all.
 */
export function searchOnce(provider: SearchProvider, query: string): Promise<Found> {
  const key = `${provider.types.join("+")}:${query.toLowerCase()}`;
  const kept = answers.get(key);
  if (kept && Date.now() - kept.at < KEPT_FOR_MS) return kept.found;

  const found = remembered(`search:${key}`, KEPT_FOR_MS / 1000, () => provider.search(query));
  answers.delete(key);
  answers.set(key, { at: Date.now(), found });
  found.catch(() => {
    if (answers.get(key)?.found === found) answers.delete(key);
  });
  // The oldest goes first: a Map keeps the order things were put in.
  const [oldest] = answers.keys();
  if (answers.size > MOST_KEPT && oldest !== undefined) answers.delete(oldest);
  return found;
}

/** Forgets every kept answer. For tests, which change what a provider says between cases. */
export function forgetSearches(): void {
  answers.clear();
}

/** Words only, in lowercase, without accents or a leading article: "The Matrix" compares equal to "matrix". */
function comparable(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}+/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/^(the|a|an) /, "");
}

/** How well a title's name answers what was typed: 3 is the name itself, 0 is no visible match. */
function matchOf(query: string, title: string): number {
  if (title === query) return 3;
  if (title.startsWith(`${query} `)) return 2;
  const words = title.split(" ");
  const every = query.split(" ").every((part) => words.some((word) => word.startsWith(part)));
  return every ? 1 : 0;
}

/**
 * About how many votes, ratings or readers a title has when nearly everyone knows it. Each
 * provider counts on its own scale (TMDB votes, IGDB ratings, Open Library readers), so this is
 * what lets a game and a film that match a search equally well be compared.
 */
const WELL_KNOWN: Record<MediaType, number> = {
  movie: 20_000,
  tv: 10_000,
  game: 2_000,
  book: 5_000,
};

/** How well known a result is, from 0 (unknown) to 1 (known to nearly everyone), in any medium. */
function standing(result: CatalogSearchResult): number {
  const popularity = Math.max(0, result.popularity ?? 0);
  return Math.min(1, Math.log1p(popularity) / Math.log1p(WELL_KNOWN[result.type]));
}

/**
 * Puts results in the order someone expects, across every medium at once: the closest names
 * first, and among names that match equally well, the best known first. Providers rank by their
 * own ideas of relevance, which put an unknown game called "Hades" above the one everybody means.
 */
export function ranked(query: string, results: CatalogSearchResult[]): CatalogSearchResult[] {
  const asked = comparable(query);
  return results
    .map((result, position) => ({
      result,
      position,
      match: matchOf(asked, comparable(result.title)),
      standing: standing(result),
    }))
    .sort((a, b) => b.match - a.match || b.standing - a.standing || a.position - b.position)
    .map(({ result }) => result);
}

const MAX_AUTHORS = 3;

/**
 * The authors a search by name was most likely about: those among the results' authors whose
 * name holds every word typed, the ones with the most books found first.
 */
export function authorsNamed(query: string, results: CatalogSearchResult[]): string[] {
  const parts = comparable(query).split(" ").filter(Boolean);
  if (parts.length === 0) return [];
  const counts = new Map<string, number>();
  for (const author of results.flatMap((result) => result.authors ?? [])) {
    const words = comparable(author).split(" ");
    if (!parts.every((part) => words.some((word) => word.startsWith(part)))) continue;
    counts.set(author, (counts.get(author) ?? 0) + 1);
  }
  return [...counts]
    .sort(([, a], [, b]) => b - a)
    .slice(0, MAX_AUTHORS)
    .map(([author]) => author);
}
