import type { Database } from "@yousiverse/db";
import { books, type MediaType, media, similarChecks, similarTitles } from "@yousiverse/db/schema";
import type { CatalogSearchResult } from "@yousiverse/integrations/catalog";
import { ProviderError } from "@yousiverse/integrations/errors";
import * as igdb from "@yousiverse/integrations/igdb";
import * as openLibrary from "@yousiverse/integrations/open-library";
import * as tmdb from "@yousiverse/integrations/tmdb";
import { asc, eq, inArray } from "drizzle-orm";
import { ensureImported } from "../catalog/import";

// What a provider calls similar changes slowly, so it is kept longer than catalog data.
const REFRESH_AFTER_MS = 30 * 24 * 60 * 60 * 1000;
// Lists stored before this were made another way (without each title's genres), so they are
// fetched again once.
const MADE_THIS_WAY_SINCE = new Date("2026-12-13T00:00:00Z");
const MAX_SIMILAR_TITLES = 20;

export type SimilarSource = { id: string; type: MediaType; providerId: string };

async function fetchSimilar(db: Database, title: SimilarSource): Promise<CatalogSearchResult[]> {
  switch (title.type) {
    case "movie":
    case "tv":
      return tmdb.getSimilar(title.type, title.providerId);
    case "game":
      return igdb.getSimilar(title.providerId);
    case "book": {
      // Open Library has no similar books, so an author's other books stand in. The author is
      // known only once the book's details have loaded.
      const bookId = await ensureImported(db, title);
      const [book] = await db
        .select({ authors: books.authors, genres: media.genres })
        .from(books)
        .innerJoin(media, eq(media.id, books.mediaId))
        .where(eq(books.mediaId, bookId));
      const [author] = book?.authors ?? [];
      if (!author) return [];
      // Open Library does not say what each of them is about; an author's books are mostly of
      // a kind, so they take this one's genres.
      const genres = book?.genres ?? [];
      return (await openLibrary.getByAuthor(author)).map((other) => ({ ...other, genres }));
    }
  }
}

async function saveSimilar(db: Database, title: SimilarSource, found: CatalogSearchResult[]) {
  const unique = new Map(
    found
      .filter((other) => !(other.type === title.type && other.providerId === title.providerId))
      .map((other) => [`${other.type}:${other.providerId}`, other]),
  );
  const rows = [...unique.values()].slice(0, MAX_SIMILAR_TITLES).map((other, position) => ({
    mediaId: title.id,
    position,
    type: other.type,
    providerId: other.providerId,
    title: other.title,
    releaseYear: other.releaseYear,
    posterUrl: other.posterUrl,
    backdropUrl: other.backdropUrl,
    genres: other.genres ?? [],
  }));

  await db.transaction(async (tx) => {
    await tx.delete(similarTitles).where(eq(similarTitles.mediaId, title.id));
    if (rows.length > 0) await tx.insert(similarTitles).values(rows);
    const checkedAt = new Date();
    await tx
      .insert(similarChecks)
      .values({ mediaId: title.id, checkedAt })
      .onConflictDoUpdate({ target: similarChecks.mediaId, set: { checkedAt } });
  });
}

/** Whether a list fetched then is recent enough, and made the way lists are made now. */
function isFresh(checkedAt: Date | undefined): boolean {
  return (
    checkedAt !== undefined &&
    checkedAt >= MADE_THIS_WAY_SINCE &&
    Date.now() - checkedAt.getTime() < REFRESH_AFTER_MS
  );
}

/**
 * Fetches and stores a title's similar titles. Returns false when nothing is stored and the
 * provider cannot be reached; `stored` says whether an old list is there to serve instead.
 */
async function refreshSimilar(
  db: Database,
  title: SimilarSource,
  stored: boolean,
): Promise<boolean> {
  try {
    await saveSimilar(db, title, await fetchSimilar(db, title));
    return true;
  } catch (error) {
    if (!(error instanceof ProviderError)) throw error;
    // The provider not knowing a title is an answer: nothing is similar to it.
    if (error.kind === "not_found") {
      await saveSimilar(db, title, []);
      return true;
    }
    console.warn(`Could not load titles similar to ${title.type} ${title.providerId}.`, error);
    return stored;
  }
}

const providerOf = (type: MediaType) =>
  type === "movie" || type === "tv" ? "tmdb" : type === "game" ? "igdb" : "open_library";

/**
 * Makes sure each title's similar titles are stored and at most a month old. Each provider is
 * asked about one title at a time, to keep within its rate limit, but the providers are asked
 * side by side. Returns false when any title's list could not be had.
 */
export async function ensureSimilarAll(db: Database, titles: SimilarSource[]): Promise<boolean> {
  if (titles.length === 0) return true;
  // When each was last fetched, read in one query: usually every list is fresh and no
  // provider is asked anything.
  const checks = await db
    .select({ mediaId: similarChecks.mediaId, checkedAt: similarChecks.checkedAt })
    .from(similarChecks)
    .where(
      inArray(
        similarChecks.mediaId,
        titles.map((title) => title.id),
      ),
    );
  const checkedAt = new Map(checks.map((check) => [check.mediaId, check.checkedAt]));

  const byProvider = new Map<string, SimilarSource[]>();
  for (const title of titles.filter((title) => !isFresh(checkedAt.get(title.id)))) {
    const provider = providerOf(title.type);
    byProvider.set(provider, [...(byProvider.get(provider) ?? []), title]);
  }
  const answers = await Promise.all(
    [...byProvider.values()].map(async (queue) => {
      let complete = true;
      for (const title of queue) {
        if (!(await refreshSimilar(db, title, checkedAt.has(title.id)))) complete = false;
      }
      return complete;
    }),
  );
  return answers.every(Boolean);
}

/** The stored similar titles of these titles, each list in its provider's order. */
export function readSimilar(db: Database, mediaIds: string[]) {
  if (mediaIds.length === 0) return Promise.resolve([]);
  return db
    .select({
      seedId: similarTitles.mediaId,
      position: similarTitles.position,
      type: similarTitles.type,
      providerId: similarTitles.providerId,
      title: similarTitles.title,
      releaseYear: similarTitles.releaseYear,
      posterUrl: similarTitles.posterUrl,
      backdropUrl: similarTitles.backdropUrl,
      genres: similarTitles.genres,
    })
    .from(similarTitles)
    .where(inArray(similarTitles.mediaId, mediaIds))
    .orderBy(asc(similarTitles.position));
}
