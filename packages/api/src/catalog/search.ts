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
  /**
   * The same search with one word cut short, for when the whole text found nothing close: each
   * provider matches the start of a word in its own way.
   */
  loosely: (cut: Shortened) => { asked: string; search: () => Promise<CatalogSearchResult[]> };
};

const joined = (...words: string[]) => words.join(" ");

export const searchProviders: SearchProvider[] = [
  {
    types: ["movie", "tv"],
    search: (query) => tmdb.searchAll(query),
    // TMDB matches the start of the last word typed, so the text ends at the cut.
    loosely: ({ before, start }) => {
      const asked = joined(...before, start);
      return { asked, search: () => tmdb.search(asked) };
    },
  },
  {
    types: ["game"],
    search: async (query) => ({ titles: await igdb.search(query), people: [] }),
    // IGDB's search matches whole words only; a name can be asked to hold a piece of text.
    loosely: ({ before, start }) => {
      const asked = joined(...before, start);
      return { asked: `named ${asked}`, search: () => igdb.searchNames(asked) };
    },
  },
  {
    types: ["book"],
    search: async (query) => ({ titles: await openLibrary.search(query), people: [] }),
    // Open Library lets any word end in `*`, so the words after the cut still count.
    loosely: ({ before, start, after }) => {
      const asked = joined(...before, `${start}*`, ...after);
      return { asked, search: () => openLibrary.search(asked) };
    },
  },
];

const KEPT_FOR_MS = 60 * 60 * 1000;
const MOST_KEPT = 600;
const answers = new Map<string, { at: number; found: Promise<unknown> }>();

/**
 * Asks a provider, unless the same question was asked in the last hour, in which case the
 * answer it gave then is used. One search of the site asks about movies and about shows
 * separately, and both are the same request to TMDB; typing in the palette repeats itself too.
 * Kept in this server's memory, and in the shared cache when there is one so other servers
 * reuse it too. A failed answer is not kept at all.
 */
function askedOnce<Answer>(key: string, ask: () => Promise<Answer>): Promise<Answer> {
  const kept = answers.get(key);
  if (kept && Date.now() - kept.at < KEPT_FOR_MS) return kept.found as Promise<Answer>;

  const found = remembered(`search:${key}`, KEPT_FOR_MS / 1000, ask);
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

/** Words only, in lowercase, without accents: what is left of a name when only its letters count. */
function spelled(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}+/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

const withoutArticle = (text: string) => text.replace(/^(the|a|an) /, "");

/** A name as it is compared, without a leading article: "The Matrix" compares equal to "matrix". */
const comparable = (text: string) => withoutArticle(spelled(text));

/** How many slips a text of this many letters may hold and still be the same name mistyped. */
function slipsAllowed(letters: number): number {
  if (letters < 5) return 0;
  if (letters < 9) return 1;
  return letters < 15 ? 2 : 3;
}

/** How alike a typed word and a name's word are: 1 when the name's word starts with it, 0 when they differ. */
function wordAlike(typed: string, word: string): number {
  if (word.startsWith(typed)) return 1;
  const allowed = slipsAllowed(typed.length);
  const slips = editDistance(typed, word, allowed);
  return slips > allowed ? 0 : 1 - slips / typed.length;
}

/**
 * How well a name answers what was typed, from 1 (the name itself) to 0 (nothing alike). Both
 * are given as `spelled` makes them. In between, from the closest down: the same letters
 * spaced differently ("daycare" for "day care"), a name that goes on after what was typed,
 * every typed word beginning a word of the name, and the same with a slip or two of the keys.
 */
function closeness(asked: string, name: string): number {
  if (!asked || !name) return 0;
  if (name === asked) return 1;
  const [run, nameRun] = [asked.replaceAll(" ", ""), name.replaceAll(" ", "")];
  if (run === nameRun) return 0.96;
  if (name.startsWith(`${asked} `)) return 0.86;

  const nameWords = name.split(" ");
  const typed = asked.split(" ");
  // A number is seldom a slip: a name without the one typed is another title ("the wicher 3"
  // is not The Wicker Man).
  const numbers = typed.filter((part) => /^\d+$/.test(part));
  if (!numbers.every((number) => nameWords.includes(number))) return 0;

  const allowed = slipsAllowed(run.length);
  const slips = editDistance(run, nameRun, allowed);
  if (slips <= allowed) return 0.92 - 0.06 * slips;
  if (run.length >= 4 && nameRun.startsWith(run)) return 0.8;

  if (typed.every((part) => nameWords.some((word) => word.startsWith(part)))) return 0.72;

  // The name goes on after what was typed, which holds a slip: "harry poter" for "Harry Potter and…".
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

/** A result this close or closer is one the person could have meant. */
const CLOSE = 0.5;
/** A title's other names count for a little less than the one it is shown by. */
const OTHER_NAME = 0.95;

/** How well one name answers what was typed, whether or not either has its article. */
function nameCloseness(query: string, name: string): number {
  const [asked, named] = [spelled(query), spelled(name)];
  const bare = closeness(withoutArticle(asked), withoutArticle(named));
  // A mistyped article ("teh matrix") reads as one only beside the name's own.
  return named === withoutArticle(named) ? bare : Math.max(bare, closeness(asked, named));
}

/** How well a result answers what was typed, by its name or any other name it goes by. */
function closenessOf(query: string, result: CatalogSearchResult): number {
  const others = (result.otherNames ?? []).map((name) => OTHER_NAME * nameCloseness(query, name));
  return Math.max(nameCloseness(query, result.title), ...others);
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

/** The count that `standing` puts half-way between unknown and known to nearly everyone. */
const HALF_KNOWN = Object.fromEntries(
  mediaTypes.map((type) => [type, Math.sqrt(WELL_KNOWN[type])]),
) as Record<MediaType, number>;

/** How well known a result is, from 0 (unknown) to 1 (known to nearly everyone), in any medium. */
function standing(result: CatalogSearchResult): number {
  const popularity = Math.max(0, result.popularity ?? 0);
  return Math.min(1, Math.log1p(popularity) / Math.log1p(WELL_KNOWN[result.type]));
}

/** How much of a result's score is its name; the rest is how well known it is. */
const NAME_SHARE = 0.7;

/**
 * Puts results in the order someone expects, across every medium at once, by one score: mostly
 * how closely the name answers what was typed, and partly how well known the title is. So the
 * Hades everyone means comes before a namesake, and a famous sequel before a namesake nobody
 * has heard of, but never before the well-known title that has the name exactly. Providers rank
 * by their own ideas of relevance; where nothing tells two results apart, their order is kept.
 * Each result carries its `score`, so answers that arrive apart can be put into one order.
 */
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

/**
 * One of each title. Open Library lists a work several times when its editions were never
 * joined, so results with the same name by the same author are one book: the copy most readers
 * have is kept, in the first one's place. Any other title given twice keeps its first copy.
 */
export function folded(results: CatalogSearchResult[]): CatalogSearchResult[] {
  const kept = new Map<string, CatalogSearchResult>();
  for (const result of results) {
    const key =
      result.type === "book"
        ? `book:${comparable(result.title)}:${comparable(result.authors?.[0] ?? "")}`
        : `${result.type}:${result.providerId}`;
    const before = kept.get(key);
    // Of the same film, show or game given twice, the first is the provider's own.
    const better = result.type === "book" && (result.popularity ?? 0) > (before?.popularity ?? 0);
    if (!before || better) kept.set(key, result);
  }
  return [...kept.values()];
}

/** A text shorter than this is still being typed; nothing is guessed from it. */
const SHORTEST_GUESSED = 4;

/**
 * What one provider finds for what was typed. When nothing it finds is close to it, the text
 * probably holds a slip or runs two words together, so the provider is asked again with one of
 * the longer words cut short, at most twice, and whatever is then close is added. Only a
 * search that found nothing close costs these extra requests, and their answers are kept too.
 * A search that found the person it names (a director, an author) was not mistyped.
 */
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
      const more = await askedOnce(`${kind}:${again.asked}`, again.search);
      guessed.push(...more.filter(isClose));
    } catch (error) {
      // The first answer stands; the guess was an extra, and nothing the person asked for is missing.
      console.error("A second try at a search failed.", error);
      break;
    }
    if (guessed.length > 0) break;
  }
  return { ...found, titles: [...guessed, ...found.titles] };
}

const MOST_STORED = 10;
/** How alike a stored name must be to what was typed, as Postgres counts shared letter triples. */
const STORED_ALIKE = 0.5;

/**
 * Titles the app already holds whose names are like what was typed, misspelled or not. This
 * is the one search that forgives a slip anywhere in a word, and it costs no provider a
 * request; it only knows titles somebody has opened. Nothing stored says how well known a
 * title is, so each counts as half-way known: someone here opened it. The same title from its
 * provider, when there is one, is the copy to keep.
 */
export async function storedTitlesLike(
  db: Database,
  query: string,
  types: MediaType[],
): Promise<CatalogSearchResult[]> {
  if (comparable(query).length < SHORTEST_GUESSED || types.length === 0) return [];
  const alike = sql<number>`word_similarity(${query}, ${media.title})`;
  const stored = await db.transaction(async (tx) => {
    // The operator below reads its threshold from this setting, which lasts for the transaction.
    await tx.execute(
      sql`select set_config('pg_trgm.word_similarity_threshold', ${String(STORED_ALIKE)}, true)`,
    );
    return tx
      .select({
        type: media.type,
        providerId: media.providerId,
        title: media.title,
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

/**
 * The authors a search by name was most likely about: those among the results' authors whose
 * name holds every word typed, the ones with the most books found first.
 */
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
