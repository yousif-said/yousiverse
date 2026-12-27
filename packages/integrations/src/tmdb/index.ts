import type {
  CatalogCreator,
  CatalogCredit,
  CatalogMaker,
  CatalogMovie,
  CatalogPerson,
  CatalogSearchResult,
  CatalogSeason,
  CatalogTvShow,
  ShelfKind,
} from "../catalog";
import { env } from "../env";
import { requestJson } from "../http";
import { genreId, genreNames } from "./genres";
import {
  appendedSeasonsResponse,
  findResponse,
  type MovieReleaseDates,
  movieResponse,
  movieSearchResponse,
  personResponse,
  searchResponse,
  type TitleCredits,
  tvListResponse,
  tvShowResponse,
} from "./schemas";

const API_URL = "https://api.themoviedb.org/3";
const IMAGE_URL = "https://image.tmdb.org/t/p";
const SEASONS_PER_REQUEST = 20;

type ImageSize = "w185" | "w342" | "w500" | "w1280";

function imageUrl(path: string | null | undefined, size: ImageSize): string | null {
  return path ? `${IMAGE_URL}/${size}${path}` : null;
}

function yearOf(date: string | null): number | null {
  return date ? Number(date.slice(0, 4)) : null;
}

function request<Schema extends Parameters<typeof requestJson>[2]>(
  path: string,
  schema: Schema,
  params: Record<string, string> = {},
) {
  const url = new URL(`${API_URL}${path}`);
  url.search = new URLSearchParams({ language: "en-US", ...params }).toString();

  const isV3Key = /^[0-9a-f]{32}$/.test(env.TMDB_API_TOKEN);
  if (isV3Key) url.searchParams.set("api_key", env.TMDB_API_TOKEN);
  const headers = isV3Key ? undefined : { Authorization: `Bearer ${env.TMDB_API_TOKEN}` };

  return requestJson("tmdb", url, schema, { headers });
}

function popularityOf(result: { vote_count?: number | null; popularity?: number | null }) {
  return Math.max(result.vote_count ?? 0, (result.popularity ?? 0) * 10);
}

export async function searchAll(
  query: string,
  page = 1,
): Promise<{ titles: CatalogSearchResult[]; people: CatalogPerson[]; more: boolean }> {
  const { results, total_pages: pages } = await request("/search/multi", searchResponse, {
    query,
    include_adult: "false",
    ...(page > 1 ? { page: String(page) } : {}),
  });

  const titles = results.flatMap((result): CatalogSearchResult[] => {
    if (result.media_type !== "movie" && result.media_type !== "tv") return [];
    const isMovie = result.media_type === "movie";
    const title = isMovie ? result.title : result.name;
    if (!title) return [];
    const original = isMovie ? result.original_title : result.original_name;
    return [
      {
        type: result.media_type,
        providerId: String(result.id),
        title,
        releaseDate: isMovie ? result.release_date : result.first_air_date,
        releaseYear: yearOf(isMovie ? result.release_date : result.first_air_date),
        posterUrl: imageUrl(result.poster_path, "w342"),
        backdropUrl: imageUrl(result.backdrop_path, "w1280"),
        otherNames: original && original !== title ? [original] : [],
        popularity: popularityOf(result),
      },
    ];
  });
  const people = results.flatMap((result): CatalogPerson[] => {
    if (result.media_type !== "person" || !result.name) return [];
    return [
      {
        id: String(result.id),
        name: result.name,
        knownFor: result.known_for_department,
        photoUrl: imageUrl(result.profile_path, "w185"),
        titles: result.known_for.flatMap((known) => known.title ?? known.name ?? []),
      },
    ];
  });
  return { titles, people, more: page < pages };
}

export async function search(query: string): Promise<CatalogSearchResult[]> {
  return (await searchAll(query)).titles;
}

const NAMED_JOBS = new Set([
  "Director",
  "Writer",
  "Screenplay",
  "Story",
  "Novel",
  "Creator",
  "Producer",
  "Executive Producer",
]);

const JOBS_OF: Record<string, string[]> = {
  Directing: ["Director"],
  Writing: ["Writer", "Screenplay", "Story", "Novel", "Creator"],
  Production: ["Producer", "Executive Producer"],
  Creator: ["Creator"],
};
const MAX_CREDITS = 150;

export async function getPerson(id: string): Promise<CatalogCreator> {
  if (!/^\d{1,12}$/.test(id)) throw new Error(`Not a TMDB person id: ${id}`);
  const person = await request(`/person/${id}`, personResponse, {
    append_to_response: "combined_credits",
  });
  const { cast, crew } = person.combined_credits;
  const worked = [
    ...crew.flatMap((credit) =>
      credit.job && NAMED_JOBS.has(credit.job) ? [{ credit, role: credit.job, acted: false }] : [],
    ),
    ...cast.flatMap((credit) =>
      credit.character && /^(self|himself|herself|themselves)\b/i.test(credit.character)
        ? []
        : [{ credit, role: credit.character ? `as ${credit.character}` : "Cast", acted: true }],
    ),
  ];

  const mainJobs = JOBS_OF[person.known_for_department ?? ""] ?? [];
  const isMain = (role: string, acted: boolean) =>
    person.known_for_department === "Acting" ? acted : mainJobs.includes(role);
  const byTitle = new Map<string, CatalogCredit & { main: boolean }>();
  for (const { credit, role, acted } of worked) {
    if (credit.media_type !== "movie" && credit.media_type !== "tv") continue;
    const isMovie = credit.media_type === "movie";
    const title = isMovie ? credit.title : credit.name;
    if (!title) continue;
    const key = `${credit.media_type}:${credit.id}`;
    const known = byTitle.get(key);
    if (known) {
      if (!known.roles.includes(role)) known.roles.push(role);
      known.main ||= isMain(role, acted);
      continue;
    }
    byTitle.set(key, {
      type: credit.media_type,
      providerId: String(credit.id),
      title,
      releaseYear: yearOf(isMovie ? credit.release_date : credit.first_air_date),
      releaseDate: isMovie ? credit.release_date : credit.first_air_date,
      posterUrl: imageUrl(credit.poster_path, "w342"),
      backdropUrl: imageUrl(credit.backdrop_path, "w1280"),
      popularity: credit.vote_count ?? 0,
      roles: [role],
      main: isMain(role, acted),
    });
  }

  const credits = [...byTitle.values()]
    .sort((a, b) => Number(b.main) - Number(a.main) || (b.popularity ?? 0) - (a.popularity ?? 0))
    .slice(0, MAX_CREDITS)
    .map(({ main: _main, ...credit }) => credit);
  return {
    id: String(person.id),
    name: person.name,
    knownFor: person.known_for_department,
    photoUrl: imageUrl(person.profile_path, "w185"),
    credits,
  };
}

function comparable(title: string): string {
  return title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
}

export async function findMovie(
  title: string,
  year: number | null,
): Promise<CatalogSearchResult | null> {
  const { results } = await request("/search/movie", movieSearchResponse, {
    query: title,
    include_adult: "false",
    ...(year ? { year: String(year) } : {}),
  });
  const wanted = comparable(title);
  const exact = results.filter((result) => comparable(result.title) === wanted);
  const close = year
    ? results.filter((result) => {
        const found = comparable(result.title);
        return found !== "" && wanted !== "" && (found.includes(wanted) || wanted.includes(found));
      })
    : [];
  const candidates = exact.length > 0 ? exact : close;
  const [movie] = candidates;
  if (!movie || candidates.length > 1) return null;
  return {
    type: "movie",
    providerId: String(movie.id),
    title: movie.title,
    releaseDate: movie.release_date,
    releaseYear: yearOf(movie.release_date),
    posterUrl: imageUrl(movie.poster_path, "w342"),
    backdropUrl: imageUrl(movie.backdrop_path, "w1280"),
  };
}

export async function findByImdbId(imdbId: string): Promise<CatalogSearchResult | null> {
  if (!/^tt\d{5,12}$/.test(imdbId)) return null;
  const found = await request(`/find/${imdbId}`, findResponse, { external_source: "imdb_id" });

  const [movie] = found.movie_results;
  if (movie) {
    return {
      type: "movie",
      providerId: String(movie.id),
      title: movie.title,
      releaseDate: movie.release_date,
      releaseYear: yearOf(movie.release_date),
      posterUrl: imageUrl(movie.poster_path, "w342"),
      backdropUrl: imageUrl(movie.backdrop_path, "w1280"),
    };
  }
  const [show] = found.tv_results;
  if (show) {
    return {
      type: "tv",
      providerId: String(show.id),
      title: show.name,
      releaseDate: show.first_air_date,
      releaseYear: yearOf(show.first_air_date),
      posterUrl: imageUrl(show.poster_path, "w342"),
      backdropUrl: imageUrl(show.backdrop_path, "w1280"),
    };
  }
  return null;
}

const MIN_VOTES = 30;
const MIN_AVERAGE = 6.5;
const ALIKE_WEIGHT = 0.6;

type Rated = { found: CatalogSearchResult; votes: number; average: number };

async function listOf(
  type: "movie" | "tv",
  path: string,
  params?: Record<string, string>,
): Promise<Rated[]> {
  const rated = (
    summary: {
      id: number;
      poster_path?: string | null;
      backdrop_path?: string | null;
      vote_count?: number | null;
      vote_average?: number | null;
      genre_ids: number[];
    },
    title: string,
    date: string | null,
  ): Rated => ({
    found: {
      type,
      providerId: String(summary.id),
      title,
      releaseYear: yearOf(date),
      releaseDate: date,
      posterUrl: imageUrl(summary.poster_path, "w342"),
      backdropUrl: imageUrl(summary.backdrop_path, "w1280"),
      genres: genreNames(type, summary.genre_ids),
    },
    votes: summary.vote_count ?? 0,
    average: summary.vote_average ?? 0,
  });
  if (type === "movie") {
    const { results } = await request(path, movieSearchResponse, params);
    return results.map((movie) => rated(movie, movie.title, movie.release_date));
  }
  const { results } = await request(path, tvListResponse, params);
  return results.map((show) => rated(show, show.name, show.first_air_date));
}

export async function getSimilar(
  type: "movie" | "tv",
  providerId: string,
): Promise<CatalogSearchResult[]> {
  const base = `/${type}/${encodeURIComponent(providerId)}`;
  const [recommended, alike] = await Promise.all([
    listOf(type, `${base}/recommendations`),
    listOf(type, `${base}/similar`),
  ]);
  const blended = new Map<string, { found: CatalogSearchResult; score: number }>();
  const add = (list: Rated[], weight: number) =>
    list.forEach(({ found, votes, average }, position) => {
      if (votes < MIN_VOTES || average < MIN_AVERAGE) return;
      const liked = (average - 5) / 2.5;
      const score =
        (blended.get(found.providerId)?.score ?? 0) + (weight * liked) / Math.sqrt(position + 1);
      blended.set(found.providerId, { found, score });
    });
  add(recommended, 1);
  add(alike, ALIKE_WEIGHT);
  return [...blended.values()].sort((a, b) => b.score - a.score).map(({ found }) => found);
}

const SHELF_SIZE = 20;
const NEW_WITHIN_DAYS = 45;
const SOON_WITHIN_DAYS = 120;
const ACCLAIMED_VOTES = { movie: 5000, tv: 2000 };
const NEW_VOTES = 10;

function daysFrom(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export async function getShelf(
  type: "movie" | "tv",
  kind: ShelfKind,
  { today, genre, page = 1 }: { today: string; genre?: string; page?: number },
): Promise<CatalogSearchResult[]> {
  const genreNumber = genre === undefined ? undefined : genreId(type, genre);
  if (genre !== undefined && genreNumber === undefined) return [];
  const ofGenre: Record<string, string> = {
    ...(genreNumber === undefined ? {} : { with_genres: String(genreNumber) }),
    ...(page > 1 ? { page: String(page) } : {}),
  };
  const date = type === "movie" ? "primary_release_date" : "first_air_date";
  const inUs: Record<string, string> =
    type === "movie" ? { region: "US", with_release_type: "2|3" } : {};
  const between = (from: string, to: string) => ({ [`${date}.gte`]: from, [`${date}.lte`]: to });

  const asked: Record<ShelfKind, () => Promise<Rated[]>> = {
    trending: () =>
      genreNumber === undefined
        ? listOf(type, `/trending/${type}/week`, ofGenre)
        : listOf(type, `/discover/${type}`, { sort_by: "popularity.desc", ...ofGenre }),
    new: () =>
      listOf(type, `/discover/${type}`, {
        sort_by: "popularity.desc",
        "vote_count.gte": String(NEW_VOTES),
        ...between(daysFrom(today, -NEW_WITHIN_DAYS), today),
        ...inUs,
        ...ofGenre,
      }),
    soon: () =>
      listOf(type, `/discover/${type}`, {
        sort_by: "popularity.desc",
        ...between(daysFrom(today, 1), daysFrom(today, SOON_WITHIN_DAYS)),
        ...inUs,
        ...ofGenre,
      }),
    acclaimed: () =>
      listOf(type, `/discover/${type}`, {
        sort_by: "vote_average.desc",
        "vote_count.gte": String(ACCLAIMED_VOTES[type]),
        ...ofGenre,
      }),
  };
  const listed = await asked[kind]();
  return listed.slice(0, SHELF_SIZE).map(({ found, votes }) => ({ ...found, popularity: votes }));
}

const THEATRICAL = 3;
const THEATRICAL_LIMITED = 2;

export function usReleaseDate(primary: string | null, releases: MovieReleaseDates): string | null {
  const us = releases.results.find((country) => country.iso_3166_1 === "US")?.release_dates ?? [];
  const earliest = (wanted: (type: number) => boolean) =>
    us
      .filter((release) => wanted(release.type))
      .map((release) => release.release_date.slice(0, 10))
      .filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date))
      .sort()[0];
  return (
    earliest((type) => type === THEATRICAL) ??
    earliest((type) => type === THEATRICAL_LIMITED) ??
    earliest(() => true) ??
    primary
  );
}

const LEADING_CAST = 12;
const MOST_PRODUCERS = 3;
const WRITING_JOBS = new Set(["Writer", "Screenplay", "Story", "Novel"]);

function makersOf(
  credits: TitleCredits,
  createdBy: { id: number; name: string; profile_path?: string | null }[] = [],
): CatalogMaker[] {
  type Named = Pick<TitleCredits["crew"][number], "id" | "name" | "profile_path"> & {
    known_for_department?: string | null;
  };
  const maker = (person: Named, job: CatalogMaker["job"], character: string | null = null) => ({
    id: String(person.id),
    name: person.name,
    knownFor: person.known_for_department ?? null,
    photoUrl: imageUrl(person.profile_path, "w185"),
    job,
    character,
  });
  const crewWith = (job: CatalogMaker["job"], wanted: (job: string) => boolean) =>
    credits.crew.filter((person) => person.job && wanted(person.job)).map((p) => maker(p, job));
  const makers = [
    ...createdBy.map((person) => maker(person, "creator")),
    ...crewWith("director", (job) => job === "Director"),
    ...crewWith("writer", (job) => WRITING_JOBS.has(job)),
    ...crewWith("producer", (job) => job === "Producer").slice(0, MOST_PRODUCERS),
    ...credits.cast.slice(0, LEADING_CAST).map((p) => maker(p, "cast", p.character)),
  ];
  return makers.filter(
    (one, index) =>
      makers.findIndex((other) => other.id === one.id && other.job === one.job) === index,
  );
}

export async function getMovie(providerId: string): Promise<CatalogMovie> {
  const movie = await request(`/movie/${encodeURIComponent(providerId)}`, movieResponse, {
    append_to_response: "release_dates,credits",
  });

  return {
    providerId: String(movie.id),
    title: movie.title,
    overview: movie.overview,
    tagline: movie.tagline,
    releaseDate: usReleaseDate(movie.release_date, movie.release_dates),
    releaseYear: yearOf(movie.release_date),
    runtimeMinutes: movie.runtime || null,
    posterUrl: imageUrl(movie.poster_path, "w500"),
    backdropUrl: imageUrl(movie.backdrop_path, "w1280"),
    genres: movie.genres.map((genre) => genre.name),
    makers: makersOf(movie.credits),
  };
}

export async function getTvShow(providerId: string): Promise<CatalogTvShow> {
  const path = `/tv/${encodeURIComponent(providerId)}`;
  const show = await request(path, tvShowResponse, { append_to_response: "credits" });

  const seasonNumbers = show.seasons.map((season) => season.season_number);
  const batches: number[][] = [];
  for (let start = 0; start < seasonNumbers.length; start += SEASONS_PER_REQUEST) {
    batches.push(seasonNumbers.slice(start, start + SEASONS_PER_REQUEST));
  }
  const appended = await Promise.all(
    batches.map((batch) =>
      request(path, appendedSeasonsResponse, {
        append_to_response: batch.map((number) => `season/${number}`).join(","),
      }),
    ),
  );
  const episodesBySeason = new Map(
    appended.flat().map((season) => [season.seasonNumber, season.episodes]),
  );

  const seasons: CatalogSeason[] = show.seasons.map((season) => ({
    seasonNumber: season.season_number,
    name: season.name,
    overview: season.overview,
    airDate: season.air_date,
    posterUrl: imageUrl(season.poster_path, "w342"),
    episodes: (episodesBySeason.get(season.season_number) ?? []).map((episode) => ({
      episodeNumber: episode.episode_number,
      name: episode.name ?? `Episode ${episode.episode_number}`,
      overview: episode.overview,
      airDate: episode.air_date,
      runtimeMinutes: episode.runtime || null,
      stillUrl: imageUrl(episode.still_path, "w500"),
    })),
  }));

  return {
    providerId: String(show.id),
    title: show.name,
    overview: show.overview,
    tagline: show.tagline,
    status: show.status,
    releaseDate: show.first_air_date,
    releaseYear: yearOf(show.first_air_date),
    posterUrl: imageUrl(show.poster_path, "w500"),
    backdropUrl: imageUrl(show.backdrop_path, "w1280"),
    genres: show.genres.map((genre) => genre.name),
    seasons,
    makers: makersOf(show.credits, show.created_by),
  };
}
