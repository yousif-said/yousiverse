import type { Database } from "@yousiverse/db";
import { discoverChecks, discoverTitles, type MediaType, mediaTypes } from "@yousiverse/db/schema";
import type { CatalogSearchResult, ShelfKind } from "@yousiverse/integrations/catalog";
import { ProviderError } from "@yousiverse/integrations/errors";
import * as igdb from "@yousiverse/integrations/igdb";
import * as openLibrary from "@yousiverse/integrations/open-library";
import * as tmdb from "@yousiverse/integrations/tmdb";
import { asc, eq, inArray } from "drizzle-orm";
import { usToday } from "../calendar/dates";
import { type Genre, genreSlug, providerWord } from "../genres";
import type { StepRunner } from "../step-runner";

export const SHELF_KINDS = ["trending", "new", "soon", "acclaimed"] as const satisfies ShelfKind[];

/** One of Discover's shelves: a kind, of one medium, and perhaps of one genre. */
export type Shelf = { kind: ShelfKind; type: MediaType; genre?: Genre };

/** The name a shelf is stored under: "trending:movie", or "acclaimed:game:shooter". */
export const shelfKey = ({ kind, type, genre }: Shelf) =>
  genre ? `${kind}:${type}:${genreSlug(genre)}` : `${kind}:${type}`;

/**
 * The shelves of one kind there are for these media. Books have nothing coming soon, because
 * Open Library knows no dates ahead of time, and a genre has a shelf only in the media whose
 * provider has a word for it.
 */
export function shelvesOf(kind: ShelfKind, types: readonly MediaType[], genre?: Genre): Shelf[] {
  return types
    .filter((type) => !(kind === "soon" && type === "book"))
    .filter((type) => genre === undefined || providerWord(genre, type) !== undefined)
    .map((type) => ({ kind, type, genre }));
}

/** The shelves the daily job keeps: every kind of every medium, of no one genre. */
export const DAILY_SHELVES: Shelf[] = SHELF_KINDS.flatMap((kind) => shelvesOf(kind, mediaTypes));

function fetchShelf({ kind, type, genre }: Shelf, today: string): Promise<CatalogSearchResult[]> {
  const word = genre && providerWord(genre, type);
  switch (type) {
    case "movie":
    case "tv":
      return tmdb.getShelf(type, kind, { today, genre: word });
    case "game":
      // IGDB counts in seconds; the middle of the day keeps the same question all day.
      return igdb.getShelf(kind, { now: new Date(`${today}T12:00:00Z`), genre: word });
    case "book":
      return kind === "soon"
        ? Promise.resolve([])
        : openLibrary.getShelf(kind, { today, subject: word });
  }
}

/**
 * Fetches a shelf and stores it in place of what it held. Titles are kept as the provider
 * described them: none joins the catalog until someone opens it. Returns how many it holds.
 */
export async function refreshShelf(db: Database, shelf: Shelf, today: string): Promise<number> {
  const key = shelfKey(shelf);
  const unique = new Map(
    (await fetchShelf(shelf, today)).map((title) => [`${title.type}:${title.providerId}`, title]),
  );
  const rows = [...unique.values()].map((title, position) => ({
    shelf: key,
    position,
    type: title.type,
    providerId: title.providerId,
    title: title.title,
    releaseYear: title.releaseYear,
    releaseDate: title.releaseDate ?? null,
    posterUrl: title.posterUrl,
    backdropUrl: title.backdropUrl,
    genres: title.genres ?? [],
  }));
  await db.transaction(async (tx) => {
    await tx.delete(discoverTitles).where(eq(discoverTitles.shelf, key));
    if (rows.length > 0) await tx.insert(discoverTitles).values(rows);
    const checkedAt = new Date();
    await tx
      .insert(discoverChecks)
      .values({ shelf: key, checkedAt })
      .onConflictDoUpdate({ target: discoverChecks.shelf, set: { checkedAt } });
  });
  return rows.length;
}

/** A shelf is fetched again once its copy is this old: what is trending changes by the day. */
const REFRESH_AFTER_MS = 24 * 60 * 60 * 1000;

const providerOf = (type: MediaType) =>
  type === "movie" || type === "tv" ? "tmdb" : type === "game" ? "igdb" : "open_library";

/**
 * Makes sure each shelf is stored and at most a day old. The daily job keeps the usual
 * shelves fresh, so this fetches only a genre's shelf the first time it is asked for that day,
 * or everything on a database nobody has filled yet. Each provider is asked for one shelf at
 * a time and the providers side by side. Returns false when a shelf could not be had; what
 * was stored before, if anything, stays.
 */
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

/** What these shelves hold, each in its provider's order. */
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
    .orderBy(asc(discoverTitles.position));
}

/**
 * The daily job: fetches every usual shelf again, one step each, so a provider that fails is
 * tried again without the others being asked twice. A shelf that cannot be had keeps
 * yesterday's copy.
 */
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
