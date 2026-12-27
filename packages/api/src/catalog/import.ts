import type { Database, Transaction } from "@yousiverse/db";
import {
  books,
  episodes,
  games,
  type MediaType,
  media,
  movies,
  type Provider,
  seasons,
  tvShows,
} from "@yousiverse/db/schema";
import type {
  CatalogBook,
  CatalogGame,
  CatalogItem,
  CatalogMovie,
  CatalogSearchResult,
  CatalogTvShow,
} from "@yousiverse/integrations/catalog";
import { ProviderError } from "@yousiverse/integrations/errors";
import * as igdb from "@yousiverse/integrations/igdb";
import * as openLibrary from "@yousiverse/integrations/open-library";
import * as tmdb from "@yousiverse/integrations/tmdb";
import { and, eq, sql } from "drizzle-orm";
import { saveMakers } from "../creators/store";
import { type Later, laterOnce } from "../later";
import { measurePoster } from "./artwork";
import { keepCover, keptCover } from "./covers";

const DAY_MS = 24 * 60 * 60 * 1000;
const REFRESH_AFTER_MS = 7 * DAY_MS;
const SETTLED_REFRESH_AFTER_MS = 30 * DAY_MS;
const SETTLES_AFTER_MS = 365 * DAY_MS;
const FINISHED_SHOWS = ["Ended", "Canceled"];

export type CatalogRef = { type: MediaType; providerId: string };

export const PROVIDER_FOR = {
  movie: "tmdb",
  tv: "tmdb",
  game: "igdb",
  book: "open_library",
} as const satisfies Record<MediaType, Provider>;

export function fromIncomingRow<Column extends string>(columns: Column[]) {
  const toSnakeCase = (name: string) => name.replace(/[A-Z]/g, (char) => `_${char.toLowerCase()}`);
  return Object.fromEntries(
    columns.map((column) => [column, sql.raw(`excluded."${toSnakeCase(column)}"`)]),
  ) as Record<Column, ReturnType<typeof sql.raw>>;
}

async function saveMedia(tx: Transaction, type: CatalogRef["type"], item: CatalogItem) {
  const values = {
    title: item.title,
    overview: item.overview,
    releaseDate: item.releaseDate,
    releaseYear: item.releaseYear,
    posterUrl: item.posterUrl,
    backdropUrl: item.backdropUrl,
    genres: item.genres,
    syncedAt: new Date(),
  };
  const [saved] = await tx
    .insert(media)
    .values({ ...values, type, provider: PROVIDER_FOR[type], providerId: item.providerId })
    .onConflictDoUpdate({ target: [media.provider, media.type, media.providerId], set: values })
    .returning({ id: media.id });
  if (!saved) throw new Error(`Saving ${type} ${item.providerId} returned no row.`);
  return saved.id;
}

function saveMovie(db: Database, movie: CatalogMovie) {
  return db.transaction(async (tx) => {
    const mediaId = await saveMedia(tx, "movie", movie);
    const details = { tagline: movie.tagline, runtimeMinutes: movie.runtimeMinutes };
    await tx
      .insert(movies)
      .values({ mediaId, ...details })
      .onConflictDoUpdate({ target: movies.mediaId, set: details });
    await saveMakers(tx, mediaId, PROVIDER_FOR.movie, movie.makers);
    return mediaId;
  });
}

function saveGame(db: Database, game: CatalogGame) {
  return db.transaction(async (tx) => {
    const mediaId = await saveMedia(tx, "game", game);
    const details = {
      platforms: game.platforms,
      developers: game.developers,
      publishers: game.publishers,
      steamAppId: game.steamAppId,
    };
    await tx
      .insert(games)
      .values({ mediaId, ...details })
      .onConflictDoUpdate({ target: games.mediaId, set: details });
    return mediaId;
  });
}

function saveBook(db: Database, book: CatalogBook, coverSource: string | null) {
  return db.transaction(async (tx) => {
    const mediaId = await saveMedia(tx, "book", book);
    const details = { authors: book.authors, pageCount: book.pageCount, coverSource };
    await tx
      .insert(books)
      .values({ mediaId, ...details })
      .onConflictDoUpdate({ target: books.mediaId, set: details });
    await saveMakers(tx, mediaId, PROVIDER_FOR.book, book.makers);
    return mediaId;
  });
}

function saveTvShow(db: Database, show: CatalogTvShow) {
  return db.transaction(async (tx) => {
    const mediaId = await saveMedia(tx, "tv", show);
    const details = { tagline: show.tagline, status: show.status };
    await tx
      .insert(tvShows)
      .values({ mediaId, ...details })
      .onConflictDoUpdate({ target: tvShows.mediaId, set: details });
    await saveMakers(tx, mediaId, PROVIDER_FOR.tv, show.makers);

    if (show.seasons.length === 0) return mediaId;
    const savedSeasons = await tx
      .insert(seasons)
      .values(show.seasons.map(({ episodes: _, ...season }) => ({ mediaId, ...season })))
      .onConflictDoUpdate({
        target: [seasons.mediaId, seasons.seasonNumber],
        set: fromIncomingRow(["name", "overview", "airDate", "posterUrl"]),
      })
      .returning({ id: seasons.id, seasonNumber: seasons.seasonNumber });
    const seasonIds = new Map(savedSeasons.map((season) => [season.seasonNumber, season.id]));

    const episodeRows = show.seasons.flatMap((season) => {
      const seasonId = seasonIds.get(season.seasonNumber);
      return seasonId ? season.episodes.map((episode) => ({ seasonId, ...episode })) : [];
    });
    if (episodeRows.length === 0) return mediaId;
    await tx
      .insert(episodes)
      .values(episodeRows)
      .onConflictDoUpdate({
        target: [episodes.seasonId, episodes.episodeNumber],
        set: fromIncomingRow(["name", "overview", "airDate", "runtimeMinutes", "stillUrl"]),
      });
    return mediaId;
  });
}

export async function ensureListed(db: Database, found: CatalogSearchResult): Promise<string> {
  const provider = PROVIDER_FOR[found.type];
  await db
    .insert(media)
    .values({
      type: found.type,
      provider,
      providerId: found.providerId,
      title: found.title,
      releaseYear: found.releaseYear,
      posterUrl: found.posterUrl,
      backdropUrl: found.backdropUrl,
    })
    .onConflictDoNothing({ target: [media.provider, media.type, media.providerId] });
  const [listed] = await db
    .select({ id: media.id })
    .from(media)
    .where(
      and(
        eq(media.provider, provider),
        eq(media.type, found.type),
        eq(media.providerId, found.providerId),
      ),
    );
  if (!listed) throw new Error(`Listing ${found.type} ${found.providerId} returned no row.`);
  return listed.id;
}

async function fetchAndSaveBook(db: Database, providerId: string, later?: Later) {
  const book = await openLibrary.getBook(providerId);
  const kept = await keptCover(db, book.providerId);
  if (kept && kept.source === book.posterUrl) {
    const mediaId = await saveBook(db, { ...book, posterUrl: kept.copy }, kept.source);
    return { mediaId, posterUrl: kept.copy };
  }
  const mediaId = await saveBook(db, book, null);
  const keep = () => keepCover(db, mediaId, book.posterUrl, kept?.copy ?? null);
  if (later) later(keep);
  else await keep();
  return { mediaId, posterUrl: book.posterUrl };
}

async function fetchAndSave(
  db: Database,
  ref: CatalogRef,
  later?: Later,
): Promise<{ mediaId: string; posterUrl: string | null }> {
  const saved = async <Item extends CatalogItem>(
    item: Item,
    save: (db: Database, item: Item) => Promise<string>,
  ) => ({ mediaId: await save(db, item), posterUrl: item.posterUrl });

  switch (ref.type) {
    case "movie":
      return saved(await tmdb.getMovie(ref.providerId), saveMovie);
    case "tv":
      return saved(await tmdb.getTvShow(ref.providerId), saveTvShow);
    case "game":
      return saved(await igdb.getGame(ref.providerId), saveGame);
    case "book":
      return fetchAndSaveBook(db, ref.providerId, later);
  }
}

async function refresh(
  db: Database,
  ref: CatalogRef,
  stored: { posterUrl: string | null; artHue: number | null } | undefined,
  later?: Later,
): Promise<string> {
  const { mediaId, posterUrl } = await fetchAndSave(db, ref, later);
  if (posterUrl && (posterUrl !== stored?.posterUrl || stored.artHue === null)) {
    await measurePoster(db, mediaId, PROVIDER_FOR[ref.type], posterUrl);
  }
  return mediaId;
}

type Stored = { type: MediaType; releaseDate: string | null; showStatus: string | null };

function isSettled({ type, releaseDate, showStatus }: Stored): boolean {
  if (type === "book") return true;
  if (type === "tv") return showStatus !== null && FINISHED_SHOWS.includes(showStatus);
  return releaseDate !== null && Date.now() - Date.parse(releaseDate) > SETTLES_AFTER_MS;
}

export async function ensureImported(
  db: Database,
  ref: CatalogRef,
  { maxAgeMs, later }: { maxAgeMs?: number; later?: Later } = {},
): Promise<string> {
  const provider = PROVIDER_FOR[ref.type];
  const [stored] = await db
    .select({
      id: media.id,
      type: media.type,
      releaseDate: media.releaseDate,
      showStatus: tvShows.status,
      syncedAt: media.syncedAt,
      posterUrl: media.posterUrl,
      artHue: media.artHue,
      creditedAt: media.creditedAt,
    })
    .from(media)
    .leftJoin(tvShows, eq(tvShows.mediaId, media.id))
    .where(
      and(
        eq(media.provider, provider),
        eq(media.type, ref.type),
        eq(media.providerId, ref.providerId),
      ),
    );
  const backgroundKey = `${ref.type}:${ref.providerId}`;

  const keptFor =
    maxAgeMs ?? (stored && isSettled(stored) ? SETTLED_REFRESH_AFTER_MS : REFRESH_AFTER_MS);
  const owesCredits = later && ref.type !== "game" && stored?.creditedAt === null;
  if (stored?.syncedAt && Date.now() - stored.syncedAt.getTime() < keptFor && !owesCredits) {
    const { id, posterUrl } = stored;
    if (posterUrl && stored.artHue === null) {
      const measure = () => measurePoster(db, id, provider, posterUrl);
      if (later) laterOnce(later, backgroundKey, measure);
      else await measure();
    }
    return id;
  }

  if (stored?.syncedAt && later) {
    laterOnce(later, backgroundKey, async () => {
      try {
        await refresh(db, ref, stored);
      } catch (error) {
        if (!(error instanceof ProviderError)) throw error;
        console.warn(`Kept stored ${ref.type} ${ref.providerId}; refresh failed.`, error);
      }
    });
    return stored.id;
  }

  try {
    return await refresh(db, ref, stored, later);
  } catch (error) {
    if (stored?.syncedAt && error instanceof ProviderError && error.kind !== "not_found") {
      console.warn(`Serving stored ${ref.type} ${ref.providerId}; refresh failed.`, error);
      return stored.id;
    }
    throw error;
  }
}
