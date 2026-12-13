import { type MediaType, mediaTypes } from "@yousiverse/db/schema";
import { type AnyColumn, type SQL, sql } from "drizzle-orm";
import { z } from "zod";
import { genreSlug } from "./words";

export { genreSlug };

/**
 * One short list of genres for every medium. Each provider has its own words ("Sci-Fi &
 * Fantasy", "Role-playing (RPG)", "hard science-fiction"), so a genre is told by a pattern its
 * words match, and names the word each provider is asked for when a shelf of that genre is
 * wanted. `media.genres` keeps the provider's own words; nothing here is stored.
 */
type GenreDefinition = {
  name: string;
  /** Matched, whatever the capitals, against each of a title's genre words. */
  pattern: string;
  /** What to ask each provider for. A medium left out has no shelf of this genre. */
  movie?: string;
  tv?: string;
  game?: string;
  /** An Open Library subject. */
  book?: string;
};

const DEFINITIONS = [
  {
    name: "Action",
    pattern: "\\baction\\b|hack and slash",
    movie: "Action",
    tv: "Action & Adventure",
    book: "action & adventure",
  },
  {
    name: "Adventure",
    pattern: "\\badventure\\b|point-and-click",
    movie: "Adventure",
    tv: "Action & Adventure",
    game: "Adventure",
    book: "adventure",
  },
  {
    name: "Animation",
    pattern: "\\banimat(ion|ed)\\b|\\banime\\b",
    movie: "Animation",
    tv: "Animation",
  },
  {
    name: "Comedy",
    pattern: "\\bcomed(y|ies)\\b|\\bhumou?r",
    movie: "Comedy",
    tv: "Comedy",
    book: "humor",
  },
  {
    name: "Crime",
    pattern: "\\bcrime\\b|\\bdetective",
    movie: "Crime",
    tv: "Crime",
    book: "crime",
  },
  { name: "Documentary", pattern: "\\bdocumentar", movie: "Documentary", tv: "Documentary" },
  { name: "Drama", pattern: "\\bdrama\\b", movie: "Drama", tv: "Drama", book: "drama" },
  {
    name: "Family",
    pattern: "\\bfamily\\b|\\bkids\\b|\\bchildren'?s\\b|\\bjuvenile\\b",
    movie: "Family",
    tv: "Family",
    book: "children's fiction",
  },
  {
    name: "Fantasy",
    pattern: "\\bfantasy\\b",
    movie: "Fantasy",
    tv: "Sci-Fi & Fantasy",
    book: "fantasy",
  },
  { name: "History", pattern: "\\bhistor(y|ical)\\b", movie: "History", book: "history" },
  { name: "Horror", pattern: "\\bhorror\\b", movie: "Horror", book: "horror" },
  { name: "Music", pattern: "\\bmusic(al)?\\b", movie: "Music", game: "Music", book: "music" },
  {
    name: "Mystery",
    pattern: "\\bmyster(y|ies)\\b",
    movie: "Mystery",
    tv: "Mystery",
    book: "mystery",
  },
  {
    name: "Romance",
    pattern: "\\bromance\\b|\\blove stories\\b",
    movie: "Romance",
    book: "romance",
  },
  {
    name: "Science fiction",
    pattern: "\\bsci(ence)?[- ]?fi(ction)?\\b",
    movie: "Science Fiction",
    tv: "Sci-Fi & Fantasy",
    book: "science fiction",
  },
  {
    name: "Thriller",
    pattern: "\\bthrillers?\\b|\\bsuspense\\b",
    movie: "Thriller",
    book: "thriller",
  },
  { name: "War", pattern: "\\bwar\\b", movie: "War", tv: "War & Politics", book: "war" },
  {
    name: "Western",
    pattern: "^westerns?$|\\bwestern (stories|fiction)\\b",
    movie: "Western",
    tv: "Western",
    book: "western stories",
  },
  { name: "Role-playing", pattern: "\\brole-?playing\\b|\\brpg\\b", game: "Role-playing (RPG)" },
  { name: "Shooter", pattern: "\\bshooter\\b", game: "Shooter" },
  { name: "Strategy", pattern: "\\bstrategy\\b|\\btactical\\b|\\bmoba\\b", game: "Strategy" },
  { name: "Simulation", pattern: "\\bsimulat(or|ion)\\b", game: "Simulator" },
  { name: "Sports", pattern: "\\bsports?\\b", game: "Sport", book: "sports" },
  { name: "Racing", pattern: "\\bracing\\b", game: "Racing" },
  { name: "Puzzle", pattern: "\\bpuzzles?\\b", game: "Puzzle" },
  { name: "Platformer", pattern: "\\bplatform(er)?\\b", game: "Platform" },
  { name: "Fighting", pattern: "\\bfighting\\b", game: "Fighting" },
  { name: "Indie", pattern: "\\bindie\\b", game: "Indie" },
  { name: "Biography", pattern: "\\b(auto)?biograph|\\bmemoirs?\\b", book: "biography" },
  { name: "Poetry", pattern: "\\bpoetry\\b|\\bpoems\\b", book: "poetry" },
  { name: "Young adult", pattern: "\\byoung adult\\b", book: "young adult fiction" },
] as const satisfies readonly GenreDefinition[];

export type Genre = (typeof DEFINITIONS)[number]["name"];

/** Every genre, in the order a menu lists them: by name. */
export const GENRES: readonly Genre[] = DEFINITIONS.map(({ name }) => name).sort((a, b) =>
  a.localeCompare(b),
);

const definitionOf = new Map<Genre, GenreDefinition>(
  DEFINITIONS.map((genre) => [genre.name, genre]),
);
const patternOf = new Map<Genre, string>(DEFINITIONS.map(({ name, pattern }) => [name, pattern]));
const tests = GENRES.map((name) => ({ name, test: new RegExp(patternOf.get(name) ?? "", "i") }));

const bySlug = new Map(GENRES.map((genre) => [genreSlug(genre), genre]));

/** The genre an address names, or undefined for one there is no such genre for. */
export const genreOfSlug = (slug: string | undefined): Genre | undefined =>
  slug === undefined ? undefined : bySlug.get(slug);

/** The genres a title's own genre words amount to, in the menu's order. */
export function genresOf(words: readonly string[]): Genre[] {
  return tests.filter(({ test }) => words.some((word) => test.test(word))).map(({ name }) => name);
}

/** Every genre any of these titles has, in the menu's order: what a filter can offer. */
export function genresAmong(titles: readonly { genres: readonly string[] }[]): Genre[] {
  const present = new Set(titles.flatMap((title) => genresOf(title.genres)));
  return GENRES.filter((genre) => present.has(genre));
}

/** The word a medium's provider is asked for to get a shelf of this genre, if it has one. */
export function providerWord(genre: Genre, type: MediaType): string | undefined {
  return definitionOf.get(genre)?.[type];
}

/** The media that have a shelf of this genre. */
export const mediaWith = (genre: Genre): MediaType[] =>
  mediaTypes.filter((type) => providerWord(genre, type) !== undefined);

/**
 * True, in SQL, for a row whose genre words (a `text[]` column) amount to this genre. Postgres
 * writes a word's edge as `\y` where JavaScript writes `\b`; the patterns use nothing else the
 * two read differently.
 */
export function holdsGenre(words: AnyColumn, genre: Genre): SQL<boolean> {
  const pattern = (definitionOf.get(genre)?.pattern ?? "").replaceAll("\\b", "\\y");
  return sql<boolean>`exists (select 1 from unnest(${words}) as word where word ~* ${pattern})`;
}

/** One genre word of a `text[]` column per row, for reading which words a set of titles has. */
export const eachWord = (words: AnyColumn) => sql<string>`unnest(${words})`;

/** A genre as an address names it ("science-fiction"), for a procedure's input. Any other text is refused. */
export const genreInput = z
  .string()
  .refine((slug) => genreOfSlug(slug) !== undefined)
  .optional();
