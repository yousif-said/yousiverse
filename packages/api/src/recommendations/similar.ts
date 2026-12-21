import type { Database } from "@yousiverse/db";
import { books, type MediaType, media, similarChecks, similarTitles } from "@yousiverse/db/schema";
import type { CatalogSearchResult } from "@yousiverse/integrations/catalog";
import { ProviderError } from "@yousiverse/integrations/errors";
import * as igdb from "@yousiverse/integrations/igdb";
import * as openLibrary from "@yousiverse/integrations/open-library";
import * as tmdb from "@yousiverse/integrations/tmdb";
import { asc, eq, inArray } from "drizzle-orm";
import { ensureImported, PROVIDER_FOR } from "../catalog/import";

const REFRESH_AFTER_MS = 30 * 24 * 60 * 60 * 1000;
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
      const bookId = await ensureImported(db, title);
      const [book] = await db
        .select({ authors: books.authors, genres: media.genres })
        .from(books)
        .innerJoin(media, eq(media.id, books.mediaId))
        .where(eq(books.mediaId, bookId));
      const [author] = book?.authors ?? [];
      if (!author) return [];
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
    releaseDate: other.releaseDate,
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

function isFresh(checkedAt: Date | undefined): boolean {
  return (
    checkedAt !== undefined &&
    checkedAt >= MADE_THIS_WAY_SINCE &&
    Date.now() - checkedAt.getTime() < REFRESH_AFTER_MS
  );
}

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
    if (error.kind === "not_found") {
      await saveSimilar(db, title, []);
      return true;
    }
    console.warn(`Could not load titles similar to ${title.type} ${title.providerId}.`, error);
    return stored;
  }
}

const providerOf = (type: MediaType) => PROVIDER_FOR[type];

export async function ensureSimilarAll(db: Database, titles: SimilarSource[]): Promise<boolean> {
  if (titles.length === 0) return true;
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

export function readSimilar(db: Database, mediaIds: string[]) {
  if (mediaIds.length === 0) return Promise.resolve([]);
  return db
    .select({
      seedId: similarTitles.mediaId,
      position: similarTitles.position,
      type: similarTitles.type,
      providerId: similarTitles.providerId,
      title: similarTitles.title,
      releaseDate: similarTitles.releaseDate,
      releaseYear: similarTitles.releaseYear,
      posterUrl: similarTitles.posterUrl,
      backdropUrl: similarTitles.backdropUrl,
      genres: similarTitles.genres,
    })
    .from(similarTitles)
    .where(inArray(similarTitles.mediaId, mediaIds))
    .orderBy(asc(similarTitles.position));
}
