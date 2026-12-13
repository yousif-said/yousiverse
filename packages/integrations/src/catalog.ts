/** Shapes every catalog provider normalizes its data into. */

/** What a Discover shelf holds: what many are into now, what is just out, what is coming, the best rated. */
export type ShelfKind = "trending" | "new" | "soon" | "acclaimed";

export type CatalogSearchResult = {
  type: "movie" | "tv" | "game" | "book";
  providerId: string;
  title: string;
  releaseYear: number | null;
  posterUrl: string | null;
  /** A wide image of the title. Only TMDB gives one with a search result. */
  backdropUrl: string | null;
  /**
   * Other names the title goes by: its name where it was made, a nickname, the name of its
   * English edition. Only a search gives them, and they only help a search find the title.
   */
  otherNames?: string[];
  /** The provider's own genre words, where a list gives them. */
  genres?: string[];
  /** The day it came or comes out, where a list gives it: for what is coming soon. */
  releaseDate?: string | null;
  /** Who wrote it. Only books found by a search say. */
  authors?: string[];
  /** Open Library's key for each of `authors`, in the same order, where the search gave them. */
  authorKeys?: string[];
  /**
   * How widely known it is, in whatever its provider counts (votes, ratings, editions). Only a
   * search gives one, and it compares titles from the same provider only.
   */
  popularity?: number;
};

/** Someone who makes films and shows, as a search finds them. */
export type CatalogPerson = {
  id: string;
  name: string;
  /** What they are mostly known for doing: "Directing", "Acting". */
  knownFor: string | null;
  photoUrl: string | null;
  /** A few titles they are known for, by name. */
  titles: string[];
};

/** A title someone worked on, with what they did on it: "Director", "as Neo". */
export type CatalogCredit = CatalogSearchResult & { roles: string[] };

/** What someone did on a title, as the app names it. */
export type MakerJob = "director" | "writer" | "producer" | "creator" | "cast" | "author";

/** Someone who made a title: its director, a writer, one of its leading cast, a book's author. */
export type CatalogMaker = {
  /** The provider's id for the person: a TMDB person id, an Open Library author key. */
  id: string;
  name: string;
  /** What they are mostly known for doing, in the provider's word: "Directing", "Acting". */
  knownFor: string | null;
  photoUrl: string | null;
  job: MakerJob;
  /** For the cast: who they play. */
  character: string | null;
};

/** A creator and what they made, as their own page shows them. */
export type CatalogCreator = {
  id: string;
  name: string;
  knownFor: string | null;
  photoUrl: string | null;
  credits: CatalogCredit[];
};

export type CatalogItem = {
  providerId: string;
  title: string;
  overview: string | null;
  /** ISO date (YYYY-MM-DD). */
  releaseDate: string | null;
  releaseYear: number | null;
  posterUrl: string | null;
  backdropUrl: string | null;
  genres: string[];
};

export type CatalogMovie = CatalogItem & {
  tagline: string | null;
  runtimeMinutes: number | null;
  makers: CatalogMaker[];
};

export type CatalogGame = CatalogItem & {
  platforms: string[];
  developers: string[];
  publishers: string[];
  /** The game's id on Steam, when it is sold there. */
  steamAppId: string | null;
};

export type CatalogBook = CatalogItem & {
  authors: string[];
  pageCount: number | null;
  makers: CatalogMaker[];
};

export type CatalogEpisode = {
  episodeNumber: number;
  name: string;
  overview: string | null;
  airDate: string | null;
  runtimeMinutes: number | null;
  stillUrl: string | null;
};

export type CatalogSeason = {
  seasonNumber: number;
  name: string;
  overview: string | null;
  airDate: string | null;
  posterUrl: string | null;
  episodes: CatalogEpisode[];
};

export type CatalogTvShow = CatalogItem & {
  tagline: string | null;
  status: string | null;
  seasons: CatalogSeason[];
  makers: CatalogMaker[];
};
