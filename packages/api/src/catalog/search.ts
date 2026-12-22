import type { Database } from "@yousiverse/db";
import { type MediaType, media, mediaTypes } from "@yousiverse/db/schema";
import type { CatalogPerson, CatalogSearchResult } from "@yousiverse/integrations/catalog";
import * as igdb from "@yousiverse/integrations/igdb";
import * as openLibrary from "@yousiverse/integrations/open-library";
import * as tmdb from "@yousiverse/integrations/tmdb";
import { editDistance, type Shortened, shortened } from "@yousiverse/integrations/words";
import { and, desc, inArray, isNotNull, sql } from "drizzle-orm";
import { remembered } from "../shared-cache";

type Found = { titles: CatalogSearchResult[]; people: CatalogPerson[] };
type SearchProvider = {
  types: MediaType[];
  search: (query: string) => Promise<Found>;
  loosely: (cut: Shortened) => { asked: string; search: () => Promise<CatalogSearchResult[]> };
};

const joined = (...words: string[]) => words.join(" ");

export const searchProviders: SearchProvider[] = [
  {
    types: ["movie", "tv"],
    search: (query) => tmdb.searchAll(query),
    loosely: ({ before, start }) => {
      const asked = joined(...before, start);
      return { asked, search: () => tmdb.search(asked) };
    },
  },
  {
    types: ["game"],
    search: async (query) => ({ titles: await igdb.search(query), people: [] }),
    loosely: ({ before, start }) => {
      const asked = joined(...before, start);
      return { asked: `named ${asked}`, search: () => igdb.searchNames(asked) };
    },
  },
  {
    types: ["book"],
    search: async (query) => ({ titles: await openLibrary.search(query), people: [] }),
    loosely: ({ before, start, after }) => {
      const asked = joined(...before, `${start}*`, ...after);
      return { asked, search: () => openLibrary.search(asked) };
    },
  },
];

const KEPT_FOR_MS = 60 * 60 * 1000;
const MOST_KEPT = 600;
const answers = new Map<string, { at: number; found: Promise<unknown> }>();

function askedOnce<Answer>(key: string, ask: () => Promise<Answer>): Promise<Answer> {
  const kept = answers.get(key);
  if (kept && Date.now() - kept.at < KEPT_FOR_MS) return kept.found as Promise<Answer>;

  const found = remembered(`search:${key}`, KEPT_FOR_MS / 1000, ask);
  answers.delete(key);
  answers.set(key, { at: Date.now(), found });
  found.catch(() => {
    if (answers.get(key)?.found === found) answers.delete(key);
  });
  const [oldest] = answers.keys();
  if (answers.size > MOST_KEPT && oldest !== undefined) answers.delete(oldest);
  return found;
}

export function forgetSearches(): void {
  answers.clear();
}

function spelled(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}+/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

const withoutArticle = (text: string) => text.replace(/^(the|a|an) /, "");

const comparable = (text: string) => withoutArticle(spelled(text));

function slipsAllowed(letters: number): number {
  if (letters < 5) return 0;
  if (letters < 9) return 1;
  return letters < 15 ? 2 : 3;
}

function wordAlike(typed: string, word: string): number {
  if (word.startsWith(typed)) return 1;
  const allowed = slipsAllowed(typed.length);
  const slips = editDistance(typed, word, allowed);
  return slips > allowed ? 0 : 1 - slips / typed.length;
}

function closeness(asked: string, name: string): number {
  if (!asked || !name) return 0;
  if (name === asked) return 1;
  const [run, nameRun] = [asked.replaceAll(" ", ""), name.replaceAll(" ", "")];
  if (run === nameRun) return 0.96;
  if (name.startsWith(`${asked} `)) return 0.86;

  const nameWords = name.split(" ");
  const typed = asked.split(" ");
  const numbers = typed.filter((part) => /^\d+$/.test(part));
  if (!numbers.every((number) => nameWords.includes(number))) return 0;

  const allowed = slipsAllowed(run.length);
  const slips = editDistance(run, nameRun, allowed);
  if (slips <= allowed) return 0.92 - 0.06 * slips;
  if (run.length >= 4 && nameRun.startsWith(run)) return 0.8;

  if (typed.every((part) => nameWords.some((word) => word.startsWith(part)))) return 0.72;

  if (allowed > 0) {
    const opening = Math.min(
      ...[run.length - 1, run.length, run.length + 1].map((length) =>
        editDistance(run, nameRun.slice(0, length), allowed),
      ),
    );
    if (opening <= allowed) return 0.74 - 0.05 * opening;
  }

  const alike = typed.map((part) => Math.max(...nameWords.map((word) => wordAlike(part, word))));
  if (alike.every((each) => each > 0)) {
    return 0.5 + 0.2 * (alike.reduce((sum, each) => sum + each, 0) / alike.length);
  }
  return 0;
}

const CLOSE = 0.5;
const OTHER_NAME = 0.95;

function nameCloseness(query: string, name: string): number {
  const [asked, named] = [spelled(query), spelled(name)];
  const bare = closeness(withoutArticle(asked), withoutArticle(named));
  return named === withoutArticle(named) ? bare : Math.max(bare, closeness(asked, named));
}

function closenessOf(query: string, result: CatalogSearchResult): number {
  const others = (result.otherNames ?? []).map((name) => OTHER_NAME * nameCloseness(query, name));
  return Math.max(nameCloseness(query, result.title), ...others);
}

const WELL_KNOWN: Record<MediaType, number> = {
  movie: 20_000,
  tv: 10_000,
  game: 2_000,
  book: 5_000,
};

const HALF_KNOWN = Object.fromEntries(
  mediaTypes.map((type) => [type, Math.sqrt(WELL_KNOWN[type])]),
) as Record<MediaType, number>;

function standing(result: CatalogSearchResult): number {
  const popularity = Math.max(0, result.popularity ?? 0);
  return Math.min(1, Math.log1p(popularity) / Math.log1p(WELL_KNOWN[result.type]));
}

const NAME_SHARE = 0.7;

export function ranked<Result extends CatalogSearchResult>(
  query: string,
  results: Result[],
): (Result & { score: number })[] {
  return results
    .map((result, position) => ({
      result,
      position,
      score: NAME_SHARE * closenessOf(query, result) + (1 - NAME_SHARE) * standing(result),
    }))
    .sort((a, b) => b.score - a.score || a.position - b.position)
    .map(({ result, score }) => ({ ...result, score }));
}

export function folded(results: CatalogSearchResult[]): CatalogSearchResult[] {
  const kept = new Map<string, CatalogSearchResult>();
  for (const result of results) {
    const key =
      result.type === "book"
        ? `book:${comparable(result.title)}:${comparable(result.authors?.[0] ?? "")}`
        : `${result.type}:${result.providerId}`;
    const before = kept.get(key);
    const better = result.type === "book" && (result.popularity ?? 0) > (before?.popularity ?? 0);
    if (!before || better) kept.set(key, result);
  }
  // A stored copy of a book may name no author, so it is not folded above: one of each provider id.
  const once = new Map<string, CatalogSearchResult>();
  for (const result of kept.values()) {
    const key = `${result.type}:${result.providerId}`;
    if (!once.has(key)) once.set(key, result);
  }
  return [...once.values()];
}

const SHORTEST_GUESSED = 4;

export async function searchThoroughly(provider: SearchProvider, query: string): Promise<Found> {
  const kind = provider.types.join("+");
  const text = query.toLowerCase();
  const found = await askedOnce(`${kind}:${text}`, () => provider.search(query));

  const isClose = (result: CatalogSearchResult) => closenessOf(query, result) >= CLOSE;
  const answered =
    found.titles.some(isClose) ||
    found.people.length > 0 ||
    authorsNamed(query, found.titles).length > 0;
  if (comparable(query).length < SHORTEST_GUESSED || answered) return found;

  const guessed: CatalogSearchResult[] = [];
  for (const cut of shortened(text)) {
    const again = provider.loosely(cut);
    try {
      const more = await askedOnce(`loosely:${kind}:${again.asked}`, again.search);
      guessed.push(...more.filter(isClose));
    } catch (error) {
      console.error("A second try at a search failed.", error);
      break;
    }
    if (guessed.length > 0) break;
  }
  return { ...found, titles: [...guessed, ...found.titles] };
}

const MOST_STORED = 10;
const STORED_ALIKE = 0.5;

export async function storedTitlesLike(
  db: Database,
  query: string,
  types: MediaType[],
): Promise<CatalogSearchResult[]> {
  if (comparable(query).length < SHORTEST_GUESSED || types.length === 0) return [];
  const alike = sql<number>`word_similarity(${query}, ${media.title})`;
  const stored = await db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('pg_trgm.word_similarity_threshold', ${String(STORED_ALIKE)}, true)`,
    );
    return tx
      .select({
        type: media.type,
        providerId: media.providerId,
        title: media.title,
        releaseDate: media.releaseDate,
        releaseYear: media.releaseYear,
        posterUrl: media.posterUrl,
        backdropUrl: media.backdropUrl,
      })
      .from(media)
      .where(
        and(
          inArray(media.type, types),
          isNotNull(media.providerId),
          sql`${query} <% ${media.title}`,
        ),
      )
      .orderBy(desc(alike), media.title)
      .limit(MOST_STORED);
  });
  return stored
    .flatMap((title) =>
      title.providerId
        ? { ...title, providerId: title.providerId, popularity: HALF_KNOWN[title.type] }
        : [],
    )
    .filter((title) => closenessOf(query, title) >= CLOSE);
}

const MAX_AUTHORS = 3;

export function authorsNamed(
  query: string,
  results: CatalogSearchResult[],
): { name: string; key: string | null }[] {
  const parts = comparable(query).split(" ").filter(Boolean);
  if (parts.length === 0) return [];
  const counts = new Map<string, { books: number; key: string | null }>();
  for (const result of results) {
    (result.authors ?? []).forEach((author, position) => {
      const words = comparable(author).split(" ");
      if (!parts.every((part) => words.some((word) => word.startsWith(part)))) return;
      const known = counts.get(author);
      counts.set(author, {
        books: (known?.books ?? 0) + 1,
        key: known?.key ?? result.authorKeys?.[position] ?? null,
      });
    });
  }
  return [...counts]
    .sort(([, a], [, b]) => b.books - a.books)
    .slice(0, MAX_AUTHORS)
    .map(([name, { key }]) => ({ name, key }));
}
