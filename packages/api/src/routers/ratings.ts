import { TRPCError } from "@trpc/server";
import {
  episodes,
  follows,
  libraryEntries,
  MAX_RATING,
  profiles,
  ratings,
  reviews,
  seasons,
} from "@yousiverse/db/schema";
import { and, asc, count, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { shownName, shownPicture } from "../people";
import { finish, ratingValue, saveRating } from "../saving";
import { resolveTarget, type Target, target } from "../targets";
import { protectedProcedure, router } from "../trpc";
import { visibleToOthers } from "../visibility";

const MAX_TITLES_ASKED = 300;

const HALF_POINTS = MAX_RATING / 2 + 1;

function ratingsOf(target: Target) {
  return "episodeId" in target
    ? eq(ratings.episodeId, target.episodeId)
    : and(eq(ratings.mediaId, target.mediaId), isNull(ratings.episodeId));
}

function summaryFields(userId: string) {
  return {
    average: sql<number | null>`avg(${ratings.value})::float`,
    count: count(ratings.id),
    mine: sql<number | null>`max(${ratings.value}) filter (where ${ratings.userId} = ${userId})`,
  };
}

export const ratingsRouter = router({
  save: protectedProcedure
    .input(z.object({ target, value: ratingValue }))
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const ids = await resolveTarget(ctx.db, input.target);
      return ctx.db.transaction(async (tx) => {
        await saveRating(tx, userId, ids, input.value);
        return finish(tx, userId, ids);
      });
    }),

  remove: protectedProcedure.input(z.object({ target })).mutation(async ({ ctx, input }) => {
    const userId = ctx.session.user.id;
    const { target } = input;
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
        message: "A review keeps its rating. Delete the review first, then clear it.",
      });
    }
    if ("mediaId" in input.target) {
      const finished = await ctx.db.$count(
        libraryEntries,
        and(
          eq(libraryEntries.userId, userId),
          eq(libraryEntries.mediaId, input.target.mediaId),
          eq(libraryEntries.status, "finished"),
        ),
      );
      if (finished > 0) {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message: "A finished title keeps its rating. Change its status first, then clear it.",
        });
      }
    }
    await ctx.db.delete(ratings).where(and(eq(ratings.userId, userId), ratingsOf(input.target)));
  }),

  summary: protectedProcedure.input(z.object({ target })).query(async ({ ctx, input }) => {
    const [summary] = await ctx.db
      .select(summaryFields(ctx.session.user.id))
      .from(ratings)
      .where(ratingsOf(input.target));
    return summary ?? { average: null, count: 0, mine: null };
  }),

  distribution: protectedProcedure.input(z.object({ target })).query(async ({ ctx, input }) => {
    const halfPoint = sql<number>`floor(${ratings.value} / 2.0)::int`;
    const rows = await ctx.db
      .select({ halfPoint, count: count() })
      .from(ratings)
      .where(ratingsOf(input.target))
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
        .where(and(inArray(ratings.mediaId, input.mediaIds), isNull(ratings.episodeId)))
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
});
