import type { Database } from "@yousiverse/db";
import {
  creators,
  media,
  providerAnswers,
  similarChecks,
  similarTitles,
} from "@yousiverse/db/schema";
import { ProviderError } from "@yousiverse/integrations/errors";
import { findTitleIds, tmdbTitleKey } from "@yousiverse/integrations/watchmode";
import { and, asc, eq, inArray, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import { refreshTitles } from "../calendar/refresh";
import { ensureCreator } from "../creators/store";
import { inBatches, type StepRunner } from "../step-runner";
import { forgetOldSearches } from "./answers";
import type { CatalogRef } from "./import";

const DAY_MS = 24 * 60 * 60 * 1000;
// TMDB's terms allow a copy to be kept for six months at most.
const TOO_OLD_MS = 150 * DAY_MS;
export const OLD_TITLES_PER_RUN = 100;
const OLD_CREATORS_PER_RUN = 20;
const TITLES_PER_STEP = 5;
const TITLE_IDS_AFTER_MS = 7 * DAY_MS;
const TITLE_IDS_READ = "watchmode:title-ids";

const tooOld = () => new Date(Date.now() - TOO_OLD_MS);

export async function findOldTitles(db: Database): Promise<CatalogRef[]> {
  const old = await db
    .select({ type: media.type, providerId: media.providerId })
    .from(media)
    .where(
      and(
        eq(media.provider, "tmdb"),
        isNotNull(media.providerId),
        or(
          lt(media.syncedAt, tooOld()),
          and(isNull(media.syncedAt), lt(media.createdAt, tooOld())),
        ),
      ),
    )
    .orderBy(sql`coalesce(${media.syncedAt}, ${media.createdAt})`, asc(media.id))
    .limit(OLD_TITLES_PER_RUN);
  if (old.length === OLD_TITLES_PER_RUN) {
    console.warn(`Today's refresh of old titles stops at ${old.length}. The rest wait.`);
  }
  return old.flatMap(({ type, providerId }) => (providerId ? { type, providerId } : []));
}

async function refreshOldCreators(db: Database): Promise<number> {
  const old = await db
    .select({ providerId: creators.providerId })
    .from(creators)
    .where(and(eq(creators.provider, "tmdb"), lt(creators.syncedAt, tooOld())))
    .orderBy(asc(creators.syncedAt))
    .limit(OLD_CREATORS_PER_RUN);
  for (const { providerId } of old) {
    try {
      await ensureCreator(db, "person", providerId);
    } catch (error) {
      if (!(error instanceof ProviderError)) throw error;
      console.warn(`Could not refresh creator ${providerId}.`, error);
      if (error.kind === "not_found") {
        await db
          .update(creators)
          .set({ syncedAt: new Date() })
          .where(and(eq(creators.provider, "tmdb"), eq(creators.providerId, providerId)));
      }
    }
  }
  return old.length;
}

async function forgetOldSimilar(db: Database): Promise<number> {
  return db.transaction(async (tx) => {
    const gone = await tx
      .delete(similarChecks)
      .where(lt(similarChecks.checkedAt, tooOld()))
      .returning({ mediaId: similarChecks.mediaId });
    for (const batch of inBatches(gone, 500)) {
      await tx.delete(similarTitles).where(
        inArray(
          similarTitles.mediaId,
          batch.map(({ mediaId }) => mediaId),
        ),
      );
    }
    return gone.length;
  });
}

/** With Watchmode's own number for a title, asking where to watch it costs half the credits. */
export async function findWatchmodeIds(db: Database): Promise<number> {
  const [lastRead] = await db
    .select({ at: providerAnswers.fetchedAt })
    .from(providerAnswers)
    .where(eq(providerAnswers.key, TITLE_IDS_READ));
  if (lastRead && Date.now() - lastRead.at.getTime() < TITLE_IDS_AFTER_MS) return 0;

  const unnumbered = await db
    .select({ id: media.id, type: media.type, tmdbId: media.providerId })
    .from(media)
    .where(
      and(
        eq(media.provider, "tmdb"),
        inArray(media.type, ["movie", "tv"]),
        isNotNull(media.providerId),
        isNull(media.watchmodeId),
      ),
    );
  const titles = unnumbered.flatMap(({ id, type, tmdbId }) =>
    (type === "movie" || type === "tv") && tmdbId ? { id, type, tmdbId } : [],
  );
  if (titles.length === 0) return 0;

  let found: Map<string, number>;
  try {
    found = await findTitleIds(titles);
  } catch (error) {
    if (!(error instanceof ProviderError)) throw error;
    console.warn("Could not read Watchmode's list of titles.", error);
    return 0;
  }
  const numbered = titles.flatMap((title) => {
    const watchmodeId = found.get(tmdbTitleKey(title));
    return watchmodeId ? { id: title.id, watchmodeId } : [];
  });
  for (const batch of inBatches(numbered, 500)) {
    const rows = sql.join(
      batch.map(({ id, watchmodeId }) => sql`(${id}::uuid, ${watchmodeId}::int)`),
      sql`, `,
    );
    await db.execute(
      sql`update ${media} set watchmode_id = numbered.watchmode_id from (values ${rows}) as numbered (id, watchmode_id) where ${media.id} = numbered.id`,
    );
  }
  const read = { answer: { found: numbered.length }, fetchedAt: new Date() };
  await db
    .insert(providerAnswers)
    .values({ key: TITLE_IDS_READ, ...read })
    .onConflictDoUpdate({ target: providerAnswers.key, set: read });
  return numbered.length;
}

export async function runCatalogUpkeep(db: Database, runStep: StepRunner) {
  const searchesForgotten = await runStep("forget-searches", () => forgetOldSearches());
  const similarForgotten = await runStep("forget-similar", () => forgetOldSimilar(db));
  const numbered = await runStep("find-watchmode-ids", () => findWatchmodeIds(db));
  const creatorsChecked = await runStep("refresh-creators", () => refreshOldCreators(db));
  const titles = await runStep("find-old-titles", () => findOldTitles(db));
  let refreshed = 0;
  for (const [index, batch] of inBatches(titles, TITLES_PER_STEP).entries()) {
    const result = await runStep(`refresh-${index}`, () => refreshTitles(db, batch));
    refreshed += result.refreshed;
  }
  return { searchesForgotten, similarForgotten, numbered, creatorsChecked, refreshed };
}
