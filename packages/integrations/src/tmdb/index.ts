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
// TMDB allows at most 20 appended sub-requests per call.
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

  // TMDB issues two credentials: a 32-character v3 key sent in the query, and a longer
  // read access token sent as a bearer token. Either works here.
  const isV3Key = /^[0-9a-f]{32}$/.test(env.TMDB_API_TOKEN);
  if (isV3Key) url.searchParams.set("api_key", env.TMDB_API_TOKEN);
  const headers = isV3Key ? undefined : { Authorization: `Bearer ${env.TMDB_API_TOKEN}` };

  return requestJson("tmdb", url, schema, { headers });
}

/**
 * One search of TMDB: the movies and shows that match, and the people who do. Both come back
 * in the same answer, so finding a director costs nothing more than finding a film.
 */
/**
 * How well known a title is, in votes. The vote count says how many people know it; TMDB's
 * popularity score says how much it is looked at now, which a new title has before it has votes.
 * One point of that score counts as about ten votes.
 */
function popularityOf(result: { vote_count?: number | null; popularity?: number | null }) {
  return Math.max(result.vote_count ?? 0, (result.popularity ?? 0) * 10);
}

export async function searchAll(
  query: string,
): Promise<{ titles: CatalogSearchResult[]; people: CatalogPerson[] }> {
  const { results } = await request("/search/multi", searchResponse, {
    query,
    include_adult: "false",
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
  return { titles, people };
}

export async function search(query: string): Promise<CatalogSearchResult[]> {
  return (await searchAll(query)).titles;
}

/** The crew jobs worth a place on someone's page. A film has hundreds of others. */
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
/** The jobs that go with what a person is mostly known for, so those titles come first. */
const JOBS_OF: Record<string, string[]> = {
  Directing: ["Director"],
  Writing: ["Writer", "Screenplay", "Story", "Novel", "Creator"],
  Production: ["Producer", "Executive Producer"],
  Creator: ["Creator"],
};
const MAX_CREDITS = 150;

/**
 * A person and the movies and shows they made or were in, with what they did on each. Titles
 * in the line of work they are known for come first, the most widely seen first among those.
 * Appearances as themselves (talk shows, documentaries about the making of) are left out.
 */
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

/** Lowercase letters and digits only, so punctuation and capitals do not stop titles matching. */
function comparable(title: string): string {
  return title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
}

/**
 * Finds the one movie a title and release year name, for matching rows imported from another
 * service. Returns null rather than guess: the title must match exactly, or, when the year is
 * known, differ only by a subtitle, and only one movie may match that way. Two films with the
 * same title and nothing to tell them apart match neither.
 */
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
  // With a year, TMDB has already narrowed the results to that year, so a title that only
  // differs by a subtitle is accepted too. Anything looser would be a guess.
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
    releaseYear: yearOf(movie.release_date),
    posterUrl: imageUrl(movie.poster_path, "w342"),
    backdropUrl: imageUrl(movie.backdrop_path, "w1280"),
  };
}

/** Finds the movie or TV show with an IMDb id such as "tt0133093". */
export async function findByImdbId(imdbId: string): Promise<CatalogSearchResult | null> {
  if (!/^tt\d{5,12}$/.test(imdbId)) return null;
  const found = await request(`/find/${imdbId}`, findResponse, { external_source: "imdb_id" });

  const [movie] = found.movie_results;
  if (movie) {
    return {
      type: "movie",
      providerId: String(movie.id),
      title: movie.title,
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
      releaseYear: yearOf(show.first_air_date),
      posterUrl: imageUrl(show.poster_path, "w342"),
      backdropUrl: imageUrl(show.backdrop_path, "w1280"),
    };
  }
  return null;
}

/** Below this many votes, TMDB's average says too little to go on. */
const MIN_VOTES = 30;
/** Out of 10. A suggestion people rated lower than this is left out. */
const MIN_AVERAGE = 6.5;
/** How much TMDB's "similar" list counts beside its "recommendations". */
const ALIKE_WEIGHT = 0.6;

type Rated = { found: CatalogSearchResult; votes: number; average: number };

/** A list of movies or of shows as TMDB gives it, each with the votes it has and their average. */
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

/**
 * The movies or shows most like this one, best match first. TMDB's "recommendations" come
 * from what the same people watched, its "similar" from shared genres and keywords; the two
 * are blended, the first counting more. Higher on a list counts for more, and so does being
 * better liked: a title rated 8.5 counts a little over twice one rated 6.5. Anything few
 * people rated, or rated poorly, is left out.
 */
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
/** How far back "new" reaches and how far ahead "coming soon" does, in days. */
const NEW_WITHIN_DAYS = 45;
const SOON_WITHIN_DAYS = 120;
/** A title needs this many votes before its average says anything. */
const ACCLAIMED_VOTES = { movie: 5000, tv: 2000 };
/** Something just out with fewer votes than this is not out where anyone is watching. */
const NEW_VOTES = 10;

function daysFrom(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/**
 * One of Discover's shelves of movies or of shows, perhaps of one genre (in TMDB's own word
 * for it). `today` is the US calendar day, which "new" and "coming soon" are counted from.
 */
export async function getShelf(
  type: "movie" | "tv",
  kind: ShelfKind,
  { today, genre }: { today: string; genre?: string },
): Promise<CatalogSearchResult[]> {
  const genreNumber = genre === undefined ? undefined : genreId(type, genre);
  if (genre !== undefined && genreNumber === undefined) return [];
  const ofGenre: Record<string, string> =
    genreNumber === undefined ? {} : { with_genres: String(genreNumber) };
  const date = type === "movie" ? "primary_release_date" : "first_air_date";
  // Theatrical releases in the US, for movies; shows have no such thing to go by.
  const inUs: Record<string, string> =
    type === "movie" ? { region: "US", with_release_type: "2|3" } : {};
  const between = (from: string, to: string) => ({ [`${date}.gte`]: from, [`${date}.lte`]: to });

  const asked: Record<ShelfKind, () => Promise<Rated[]>> = {
    // TMDB's own trending list cannot be narrowed to a genre; the most popular of one stands in.
    trending: () =>
      genreNumber === undefined
        ? listOf(type, `/trending/${type}/week`)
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

/**
 * The day a movie comes out in the US: its earliest wide theatrical release there, else its
 * earliest limited one, else its earliest US release of any kind (premiere, digital), else the
 * date TMDB leads with, which is its earliest release anywhere.
 */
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

/** How many of the cast, in billing order, and how many producers, a title's page names. */
const LEADING_CAST = 12;
const MOST_PRODUCERS = 3;
const WRITING_JOBS = new Set(["Writer", "Screenplay", "Story", "Novel"]);

/**
 * Who made a movie or a show, in the order its page names them: whoever created it, its
 * directors, writers, a few producers, then its leading cast. One person can hold several jobs.
 */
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
  // Someone credited twice for one job ("Screenplay" and "Story") is named once.
  return makers.filter(
    (one, index) =>
      makers.findIndex((other) => other.id === one.id && other.job === one.job) === index,
  );
}

export async function getMovie(providerId: string): Promise<CatalogMovie> {
  // The release dates and the credits come in the same answer, so neither costs a request.
  const movie = await request(`/movie/${encodeURIComponent(providerId)}`, movieResponse, {
    append_to_response: "release_dates,credits",
  });

  return {
    providerId: String(movie.id),
    title: movie.title,
    overview: movie.overview,
    tagline: movie.tagline,
    releaseDate: usReleaseDate(movie.release_date, movie.release_dates),
    // The year it first came out anywhere, as search results give it.
    releaseYear: yearOf(movie.release_date),
    runtimeMinutes: movie.runtime || null,
    posterUrl: imageUrl(movie.poster_path, "w500"),
    backdropUrl: imageUrl(movie.backdrop_path, "w1280"),
    genres: movie.genres.map((genre) => genre.name),
    makers: makersOf(movie.credits),
  };
}

/** Fetches a show with every season and episode. */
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
