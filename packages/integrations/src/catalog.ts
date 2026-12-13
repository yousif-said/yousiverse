export type ShelfKind = "trending" | "new" | "soon" | "acclaimed";

export type CatalogSearchResult = {
  type: "movie" | "tv" | "game" | "book";
  providerId: string;
  title: string;
  releaseYear: number | null;
  posterUrl: string | null;

  backdropUrl: string | null;

  otherNames?: string[];

  genres?: string[];

  releaseDate?: string | null;

  authors?: string[];

  authorKeys?: string[];

  popularity?: number;
};

export type CatalogPerson = {
  id: string;
  name: string;

  knownFor: string | null;
  photoUrl: string | null;

  titles: string[];
};

export type CatalogCredit = CatalogSearchResult & { roles: string[] };

export type MakerJob = "director" | "writer" | "producer" | "creator" | "cast" | "author";

export type CatalogMaker = {
  id: string;
  name: string;

  knownFor: string | null;
  photoUrl: string | null;
  job: MakerJob;

  character: string | null;
};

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
