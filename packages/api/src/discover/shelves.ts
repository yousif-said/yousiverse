import type { Database } from "@yousiverse/db";
import { discoverChecks, discoverTitles, type MediaType, mediaTypes } from "@yousiverse/db/schema";
import type { CatalogSearchResult, ShelfKind } from "@yousiverse/integrations/catalog";
import { ProviderError } from "@yousiverse/integrations/errors";
import * as igdb from "@yousiverse/integrations/igdb";
import * as openLibrary from "@yousiverse/integrations/open-library";
import * as tmdb from "@yousiverse/integrations/tmdb";
import { asc, eq, inArray } from "drizzle-orm";
import { usToday } from "../calendar/dates";
import { PROVIDER_FOR } from "../catalog/import";
import { type Genre, genreSlug, providerWord } from "../genres";
import type { StepRunner } from "../step-runner";

export const SHELF_KINDS = ["trending", "new", "soon", "acclaimed"] as const satisfies ShelfKind[];

/** `page` is the provider's page: the daily job keeps the first, a later one is fetched when asked for. */
export type Shelf = { kind: ShelfKind; type: MediaType; genre?: Genre; page?: number };

const POSITIONS_PER_PAGE = 1000;

export const shelfKey = ({ kind, type, genre, page = 1 }: Shelf) =>
  [kind, type, ...(genre ? [genreSlug(genre)] : []), ...(page > 1 ? [`p${page}`] : [])].join(":");

export const pageOfShelf = (key: string) => Number(/:p(\d+)$/.exec(key)?.[1] ?? 1);

export function shelvesOf(kind: ShelfKind, types: readonly MediaType[], genre?: Genre): Shelf[] {
  return types
    .filter((type) => !(kind === "soon" && type === "book"))
    .filter((type) => genre === undefined || providerWord(genre, type) !== undefined)
    .map((type) => ({ kind, type, genre }));
}

export const DAILY_SHELVES: Shelf[] = SHELF_KINDS.flatMap((kind) => shelvesOf(kind, mediaTypes));

function fetchShelf(
  { kind, type, genre, page }: Shelf,
  today: string,
): Promise<CatalogSearchResult[]> {
  const word = genre && providerWord(genre, type);
  switch (type) {
    case "movie":
    case "tv":
      return tmdb.getShelf(type, kind, { today, genre: word, page });
    case "game":
      return igdb.getShelf(kind, { now: new Date(`${today}T12:00:00Z`), genre: word, page });
    case "book":
      return kind === "soon"
        ? Promise.resolve([])
        : openLibrary.getShelf(kind, { today, subject: word, page });
  }
}

export async function refreshShelf(db: Database, shelf: Shelf, today: string): Promise<number> {
  const key = shelfKey(shelf);
  const unique = new Map(
    (await fetchShelf(shelf, today)).map((title) => [`${title.type}:${title.providerId}`, title]),
  );
  const first = ((shelf.page ?? 1) - 1) * POSITIONS_PER_PAGE;
  const rows = [...unique.values()].map((title, position) => ({
    shelf: key,
    position: first + position,
    type: title.type,
    providerId: title.providerId,
    title: title.title,
    releaseYear: title.releaseYear,
    releaseDate: title.releaseDate,
    posterUrl: title.posterUrl,
    backdropUrl: title.backdropUrl,
    genres: title.genres ?? [],
  }));
  await db.transaction(async (tx) => {
    await tx.delete(discoverTitles).where(eq(discoverTitles.shelf, key));
    // Two requests can refresh one shelf at once; the second finds the first's rows and keeps them.
    if (rows.length > 0) await tx.insert(discoverTitles).values(rows).onConflictDoNothing();
    const checkedAt = new Date();
    await tx
      .insert(discoverChecks)
      .values({ shelf: key, checkedAt })
      .onConflictDoUpdate({ target: discoverChecks.shelf, set: { checkedAt } });
  });
  return rows.length;
}

const REFRESH_AFTER_MS = 24 * 60 * 60 * 1000;
const providerOf = (type: MediaType) => PROVIDER_FOR[type];

export async function ensureShelves(
  db: Database,
  shelves: Shelf[],
  today: string,
): Promise<boolean> {
  if (shelves.length === 0) return true;
  const checks = await db
    .select()
    .from(discoverChecks)
    .where(inArray(discoverChecks.shelf, shelves.map(shelfKey)));
  const checkedAt = new Map(checks.map((check) => [check.shelf, check.checkedAt.getTime()]));
  const due = shelves.filter(
    (shelf) => Date.now() - (checkedAt.get(shelfKey(shelf)) ?? 0) >= REFRESH_AFTER_MS,
  );

  const queues = new Map<string, Shelf[]>();
  for (const shelf of due) {
    const provider = providerOf(shelf.type);
    queues.set(provider, [...(queues.get(provider) ?? []), shelf]);
  }
  const answers = await Promise.all(
    [...queues.values()].map(async (queue) => {
      let complete = true;
      for (const shelf of queue) {
        try {
          await refreshShelf(db, shelf, today);
        } catch (error) {
          if (!(error instanceof ProviderError)) throw error;
          console.warn(`Could not load Discover's shelf ${shelfKey(shelf)}.`, error);
          complete = false;
        }
      }
      return complete;
    }),
  );
  return answers.every(Boolean);
}

export function readShelves(db: Database, shelves: Shelf[]) {
  if (shelves.length === 0) return Promise.resolve([]);
  return db
    .select({
      shelf: discoverTitles.shelf,
      type: discoverTitles.type,
      providerId: discoverTitles.providerId,
      title: discoverTitles.title,
      releaseYear: discoverTitles.releaseYear,
      releaseDate: discoverTitles.releaseDate,
      posterUrl: discoverTitles.posterUrl,
      backdropUrl: discoverTitles.backdropUrl,
      genres: discoverTitles.genres,
    })
    .from(discoverTitles)
    .where(inArray(discoverTitles.shelf, shelves.map(shelfKey)))
    .orderBy(asc(discoverTitles.position), asc(discoverTitles.shelf));
}

export async function runDiscoverRefresh(
  db: Database,
  step: StepRunner,
  today: string = usToday(),
): Promise<{ refreshed: number; failed: number }> {
  let [refreshed, failed] = [0, 0];
  for (const shelf of DAILY_SHELVES) {
    const key = shelfKey(shelf);
    const held = await step(`refresh ${key}`, async () => {
      try {
        return await refreshShelf(db, shelf, today);
      } catch (error) {
        if (!(error instanceof ProviderError)) throw error;
        console.warn(`Could not refresh Discover's shelf ${key}.`, error);
        return -1;
      }
    });
    if (held < 0) failed += 1;
    else refreshed += 1;
  }
  return { refreshed, failed };
}
