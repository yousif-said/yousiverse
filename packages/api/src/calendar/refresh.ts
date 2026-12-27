import type { Database } from "@yousiverse/db";
import { libraryEntries, media, tvShows } from "@yousiverse/db/schema";
import { ProviderError } from "@yousiverse/integrations/errors";
import {
  and,
  asc,
  eq,
  gte,
  inArray,
  isNotNull,
  isNull,
  lt,
  ne,
  notInArray,
  or,
  sql,
} from "drizzle-orm";
import { type CatalogRef, ensureImported, PROVIDER_FOR } from "../catalog/import";
import { inBatches, type StepRunner } from "../step-runner";
import { addDays, usToday } from "./dates";

const DAY_MS = 24 * 60 * 60 * 1000;
const REFRESH_OLDER_THAN_MS = 3 * DAY_MS;
export const TITLES_PER_RUN = 150;
const TITLES_PER_STEP = 5;
const FINISHED_SHOW_STATES = ["Ended", "Canceled"];
const DATE_SETTLES_AFTER_DAYS = 30;

export async function findTitlesToRefresh(db: Database): Promise<CatalogRef[]> {
  const inALibrary = inArray(
    media.id,
    db
      .select({ mediaId: libraryEntries.mediaId })
      .from(libraryEntries)
      .where(ne(libraryEntries.status, "dropped")),
  );
  const stale = or(
    isNull(media.syncedAt),
    lt(media.syncedAt, new Date(Date.now() - REFRESH_OLDER_THAN_MS)),
  );
  const unsettled = or(
    and(
      eq(media.type, "tv"),
      or(isNull(tvShows.status), notInArray(tvShows.status, FINISHED_SHOW_STATES)),
    ),
    and(
      inArray(media.type, ["movie", "game"]),
      or(
        isNull(media.releaseDate),
        gte(media.releaseDate, addDays(usToday(), -DATE_SETTLES_AFTER_DAYS)),
      ),
    ),
  );

  const titles = await db
    .select({ type: media.type, providerId: media.providerId })
    .from(media)
    .leftJoin(tvShows, eq(tvShows.mediaId, media.id))
    .where(and(inALibrary, stale, unsettled, isNotNull(media.providerId)))
    .orderBy(sql`${media.syncedAt} asc nulls first`, asc(media.id))
    .limit(TITLES_PER_RUN);
  if (titles.length === TITLES_PER_RUN) {
    console.warn(`Today's calendar refresh stops at ${titles.length} titles. The rest wait.`);
  }
  return titles.flatMap((title) =>
    title.providerId ? { type: title.type, providerId: title.providerId } : [],
  );
}

export async function refreshTitles(db: Database, titles: CatalogRef[]) {
  const result = { refreshed: 0, failed: 0 };
  for (const title of titles) {
    try {
      await ensureImported(db, title, { maxAgeMs: REFRESH_OLDER_THAN_MS });
      result.refreshed += 1;
    } catch (error) {
      if (!(error instanceof ProviderError)) throw error;
      console.warn(`Could not refresh ${title.type} ${title.providerId}.`, error);
      result.failed += 1;
      if (error.kind === "not_found") {
        await db
          .update(media)
          .set({ syncedAt: new Date() })
          .where(
            and(
              eq(media.provider, PROVIDER_FOR[title.type]),
              eq(media.type, title.type),
              eq(media.providerId, title.providerId),
            ),
          );
      }
    }
  }
  return result;
}

export async function runCalendarRefresh(db: Database, runStep: StepRunner) {
  const titles = await runStep("find-titles", () => findTitlesToRefresh(db));
  let refreshed = 0;
  for (const [index, batch] of inBatches(titles, TITLES_PER_STEP).entries()) {
    const result = await runStep(`refresh-${index}`, () => refreshTitles(db, batch));
    refreshed += result.refreshed;
  }
  return { titles: titles.length, refreshed };
}
