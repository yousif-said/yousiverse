import { TRPCError } from "@trpc/server";
import type { Database } from "@yousiverse/db";
import {
  episodes,
  episodeWatches,
  follows,
  libraryEntries,
  MAX_RATING,
  profiles,
  ratings,
  reviews,
  seasonRanks,
  seasonRatings,
  seasons,
} from "@yousiverse/db/schema";
import { and, asc, count, desc, eq, inArray, isNull, lte, notInArray, sql } from "drizzle-orm";
import { z } from "zod";
import { usToday } from "../calendar/dates";
import { shownName, shownPicture } from "../people";
import { finish, ratingValue, requireReleased, saveRating, startShow } from "../saving";
import { resolveTarget, type Target, target } from "../targets";
import { protectedProcedure, router } from "../trpc";
import { countsInAverage, visibleToOthers } from "../visibility";

const MAX_TITLES_ASKED = 300;
const MAX_SEASONS_RANKED = 200;
const HALF_POINTS = MAX_RATING / 2 + 1;

function ratingsOf(target: Target) {
  return "episodeId" in target
    ? eq(ratings.episodeId, target.episodeId)
    : and(eq(ratings.mediaId, target.mediaId), isNull(ratings.episodeId));
}

const seasonTarget = z.object({ seasonId: z.uuid() });
const rated = z.union([target, seasonTarget]);
type Rated = z.infer<typeof rated>;

function ratingsFor(target: Rated) {
  return "seasonId" in target
    ? { table: seasonRatings, where: eq(seasonRatings.seasonId, target.seasonId) }
    : { table: ratings, where: ratingsOf(target) };
}

function summaryFields(userId: string, table: typeof ratings | typeof seasonRatings = ratings) {
  const counted = countsInAverage(table);
  return {
    average: sql<number | null>`avg(${table.value}) filter (where ${counted})::float`,
    count: sql<number>`(count(*) filter (where ${counted}))::int`,
    mine: sql<number | null>`max(${table.value}) filter (where ${table.userId} = ${userId})`,
  };
}

const episodesOf = (db: Pick<Database, "select">, seasonId: string) =>
  db.select({ id: episodes.id }).from(episodes).where(eq(episodes.seasonId, seasonId));

async function rateSeason(db: Database, userId: string, seasonId: string, value: number) {
  const [season] = await db
    .select({ mediaId: seasons.mediaId })
    .from(seasons)
    .where(eq(seasons.id, seasonId));
  if (!season) throw new TRPCError({ code: "NOT_FOUND" });
  const aired = await db
    .select({ id: episodes.id })
    .from(episodes)
    .where(and(eq(episodes.seasonId, seasonId), lte(episodes.airDate, usToday())));
  return db.transaction(async (tx) => {
    await tx
      .insert(seasonRatings)
      .values({ userId, seasonId, value })
      .onConflictDoUpdate({
        target: [seasonRatings.userId, seasonRatings.seasonId],
        set: { value, updatedAt: new Date() },
      });
    const marked =
      aired.length === 0
        ? []
        : await tx
            .insert(episodeWatches)
            .values(aired.map((episode) => ({ userId, episodeId: episode.id })))
            .onConflictDoNothing({ target: [episodeWatches.userId, episodeWatches.episodeId] })
            .returning({ id: episodeWatches.episodeId });
    await startShow(tx, userId, season.mediaId);
    return { finished: false, watched: marked.length > 0 };
  });
}

async function unrateSeason(db: Database, userId: string, seasonId: string) {
  await db.transaction(async (tx) => {
    await tx
      .delete(seasonRatings)
      .where(and(eq(seasonRatings.userId, userId), eq(seasonRatings.seasonId, seasonId)));
    const ratedByMe = tx
      .select({ id: ratings.episodeId })
      .from(ratings)
      .innerJoin(episodes, eq(episodes.id, ratings.episodeId))
      .where(and(eq(ratings.userId, userId), eq(episodes.seasonId, seasonId)));
    await tx
      .delete(episodeWatches)
      .where(
        and(
          eq(episodeWatches.userId, userId),
          inArray(episodeWatches.episodeId, episodesOf(tx, seasonId)),
          notInArray(episodeWatches.episodeId, ratedByMe),
        ),
      );
  });
}

const ranksOf = (db: Pick<Database, "select">, userId: string, mediaId: string) =>
  and(
    eq(seasonRanks.userId, userId),
    inArray(
      seasonRanks.seasonId,
      db.select({ id: seasons.id }).from(seasons).where(eq(seasons.mediaId, mediaId)),
    ),
  );

export const ratingsRouter = router({
  save: protectedProcedure
    .input(z.object({ target: rated, value: ratingValue }))
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      if ("seasonId" in input.target) {
        return rateSeason(ctx.db, userId, input.target.seasonId, input.value);
      }
      const ids = await resolveTarget(ctx.db, input.target);
      if (!ids.episodeId) await requireReleased(ctx.db, ids.mediaId);
      return ctx.db.transaction(async (tx) => {
        await saveRating(tx, userId, ids, input.value);
        return finish(tx, userId, ids);
      });
    }),

  remove: protectedProcedure.input(z.object({ target: rated })).mutation(async ({ ctx, input }) => {
    const userId = ctx.session.user.id;
    const { target } = input;
    if ("seasonId" in target) return unrateSeason(ctx.db, userId, target.seasonId);
    const reviewed = await ctx.db.$count(
      reviews,
      and(
        eq(reviews.userId, userId),
        "episodeId" in target
          ? eq(reviews.episodeId, target.episodeId)
          : and(eq(reviews.mediaId, target.mediaId), isNull(reviews.episodeId)),
      ),
    );
    if (reviewed > 0) {
      throw new TRPCError({
        code: "PRECONDITION_FAILED",
        message: "Delete your review before clearing this rating",
      });
    }
    if ("mediaId" in target) {
      const finished = await ctx.db.$count(
        libraryEntries,
        and(
          eq(libraryEntries.userId, userId),
          eq(libraryEntries.mediaId, target.mediaId),
          eq(libraryEntries.status, "finished"),
        ),
      );
      if (finished > 0) {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message: "Change the status from finished before clearing this rating",
        });
      }
    }
    await ctx.db.transaction(async (tx) => {
      await tx.delete(ratings).where(and(eq(ratings.userId, userId), ratingsOf(target)));
      if ("episodeId" in target) {
        await tx
          .delete(episodeWatches)
          .where(
            and(eq(episodeWatches.userId, userId), eq(episodeWatches.episodeId, target.episodeId)),
          );
      }
    });
  }),

  summary: protectedProcedure.input(z.object({ target: rated })).query(async ({ ctx, input }) => {
    const { table, where } = ratingsFor(input.target);
    const [summary] = await ctx.db
      .select(summaryFields(ctx.session.user.id, table))
      .from(table)
      .where(where);
    return summary ?? { average: null, count: 0, mine: null };
  }),

  distribution: protectedProcedure
    .input(z.object({ target: rated }))
    .query(async ({ ctx, input }) => {
      const { table, where } = ratingsFor(input.target);
      const halfPoint = sql<number>`floor(${table.value} / 2.0)::int`;
      const rows = await ctx.db
        .select({ halfPoint, count: count() })
        .from(table)
        .where(and(where, countsInAverage(table)))
        .groupBy(halfPoint);
      const bars = new Array<number>(HALF_POINTS).fill(0);
      for (const row of rows) bars[row.halfPoint] = row.count;
      return bars;
    }),

  fromFollowing: protectedProcedure.input(z.object({ target })).query(async ({ ctx, input }) => {
    const viewerId = ctx.session?.user.id;
    if (!viewerId) return [];
    const followed = ctx.db
      .select({ id: follows.followedId })
      .from(follows)
      .where(eq(follows.followerId, viewerId));
    return ctx.db
      .select({
        username: profiles.username,
        name: shownName,
        picture: shownPicture,
        value: ratings.value,
      })
      .from(ratings)
      .innerJoin(profiles, eq(profiles.userId, ratings.userId))
      .innerJoin(
        libraryEntries,
        and(eq(libraryEntries.userId, ratings.userId), eq(libraryEntries.mediaId, ratings.mediaId)),
      )
      .where(
        and(
          ratingsOf(input.target),
          inArray(ratings.userId, followed),
          visibleToOthers(viewerId, libraryEntries.userId, libraryEntries.visibility),
        ),
      )
      .orderBy(desc(ratings.value), asc(profiles.username));
  }),

  mine: protectedProcedure
    .input(z.object({ mediaIds: z.array(z.uuid()).max(MAX_TITLES_ASKED) }))
    .query(async ({ ctx, input }) => {
      if (input.mediaIds.length === 0) return [];
      return ctx.db
        .select({ mediaId: ratings.mediaId, value: ratings.value })
        .from(ratings)
        .where(
          and(
            eq(ratings.userId, ctx.session.user.id),
            inArray(ratings.mediaId, input.mediaIds),
            isNull(ratings.episodeId),
          ),
        );
    }),

  averages: protectedProcedure
    .input(z.object({ mediaIds: z.array(z.uuid()).max(MAX_TITLES_ASKED) }))
    .query(async ({ ctx, input }) => {
      if (input.mediaIds.length === 0) return [];
      return ctx.db
        .select({
          mediaId: ratings.mediaId,
          average: sql<number>`avg(${ratings.value})::float`,
          count: count(),
        })
        .from(ratings)
        .where(
          and(
            inArray(ratings.mediaId, input.mediaIds),
            isNull(ratings.episodeId),
            countsInAverage(ratings),
          ),
        )
        .groupBy(ratings.mediaId);
    }),

  forShow: protectedProcedure
    .input(z.object({ mediaId: z.uuid() }))
    .query(async ({ ctx, input }) => {
      return ctx.db
        .select({ episodeId: episodes.id, ...summaryFields(ctx.session.user.id) })
        .from(ratings)
        .innerJoin(episodes, eq(episodes.id, ratings.episodeId))
        .innerJoin(seasons, eq(seasons.id, episodes.seasonId))
        .where(eq(seasons.mediaId, input.mediaId))
        .groupBy(episodes.id);
    }),

  forSeasons: protectedProcedure
    .input(z.object({ mediaId: z.uuid() }))
    .query(async ({ ctx, input }) => {
      return ctx.db
        .select({
          seasonId: seasonRatings.seasonId,
          ...summaryFields(ctx.session.user.id, seasonRatings),
        })
        .from(seasonRatings)
        .innerJoin(seasons, eq(seasons.id, seasonRatings.seasonId))
        .where(eq(seasons.mediaId, input.mediaId))
        .groupBy(seasonRatings.seasonId);
    }),

  forSeason: protectedProcedure
    .input(z.object({ seasonId: z.uuid() }))
    .query(async ({ ctx, input }) => {
      return ctx.db
        .select({ episodeId: episodes.id, ...summaryFields(ctx.session.user.id) })
        .from(ratings)
        .innerJoin(episodes, eq(episodes.id, ratings.episodeId))
        .where(eq(episodes.seasonId, input.seasonId))
        .groupBy(episodes.id);
    }),

  seasonRanking: protectedProcedure
    .input(z.object({ mediaId: z.uuid() }))
    .query(async ({ ctx, input }) => {
      const ranked = await ctx.db
        .select({ seasonId: seasonRanks.seasonId })
        .from(seasonRanks)
        .where(ranksOf(ctx.db, ctx.session.user.id, input.mediaId))
        .orderBy(asc(seasonRanks.position));
      return ranked.map(({ seasonId }) => seasonId);
    }),

  rankSeasons: protectedProcedure
    .input(z.object({ mediaId: z.uuid(), seasonIds: z.array(z.uuid()).max(MAX_SEASONS_RANKED) }))
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const seasonIds = [...new Set(input.seasonIds)];
      const out = await ctx.db
        .selectDistinct({ id: seasons.id })
        .from(seasons)
        .innerJoin(episodes, eq(episodes.seasonId, seasons.id))
        .where(
          and(
            eq(seasons.mediaId, input.mediaId),
            inArray(seasons.id, seasonIds),
            lte(episodes.airDate, usToday()),
          ),
        );
      if (out.length < seasonIds.length) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Only seasons of this show that have aired can be ranked",
        });
      }
      await ctx.db.transaction(async (tx) => {
        await tx.delete(seasonRanks).where(ranksOf(tx, userId, input.mediaId));
        if (seasonIds.length === 0) return;
        await tx
          .insert(seasonRanks)
          .values(seasonIds.map((seasonId, position) => ({ userId, seasonId, position })));
      });
    }),
});
