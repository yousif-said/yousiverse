import { TRPCError } from "@trpc/server";
import type { Database } from "@yousiverse/db";
import {
  episodes,
  follows,
  media,
  profiles,
  ratings,
  reviewReplies,
  reviews,
  seasons,
  visibilities,
} from "@yousiverse/db/schema";
import { and, asc, desc, eq, gte, isNull, ne, or, sql } from "drizzle-orm";
import { z } from "zod";
import { senderName, shownName, shownPicture } from "../people";
import { queuePush } from "../push";
import { reactionsTo } from "../reactions";
import {
  finish,
  MAX_REVIEW_LENGTH,
  ratingValue,
  requireReleased,
  saveRating,
  usualVisibility,
} from "../saving";
import { spoilerKeptFrom } from "../spoilers";
import { resolveTarget, type Target, target } from "../targets";
import { titleSummary, withPages } from "../titles";
import { protectedProcedure, router } from "../trpc";
import { notBlocked, visibleToOthers } from "../visibility";

const MAX_REVIEWS_SHOWN = 50;
export const MAX_REPLY_LENGTH = 1000;
const MAX_REPLIES_SHOWN = 100;
const RECENT_MS = 14 * 24 * 60 * 60 * 1000;
const MAX_REPLY_NEWS = 30;

const replyCountFor = (viewerId: string) =>
  sql<number>`(select count(*)::int from ${reviewReplies} where ${reviewReplies.reviewId} = ${reviews.id} and ${notBlocked(viewerId, reviewReplies.userId)})`;

export async function requireReadableReview(db: Database, viewerId: string, reviewId: string) {
  const [review] = await db
    .select({ id: reviews.id, userId: reviews.userId })
    .from(reviews)
    .where(
      and(
        eq(reviews.id, reviewId),
        or(
          eq(reviews.userId, viewerId),
          visibleToOthers(viewerId, reviews.userId, reviews.visibility),
        ),
      ),
    );
  if (!review) throw new TRPCError({ code: "NOT_FOUND" });
  return review;
}

function reviewsOf(target: Target) {
  return "episodeId" in target
    ? eq(reviews.episodeId, target.episodeId)
    : and(eq(reviews.mediaId, target.mediaId), isNull(reviews.episodeId));
}

const authorsRating = and(
  eq(ratings.userId, reviews.userId),
  eq(ratings.mediaId, reviews.mediaId),
  sql`${ratings.episodeId} is not distinct from ${reviews.episodeId}`,
);

export async function findReplyNews(db: Database, userId: string) {
  const found = await db
    .select({
      id: reviewReplies.id,
      reviewId: reviewReplies.reviewId,
      body: reviewReplies.body,
      createdAt: reviewReplies.createdAt,
      isNew: sql<boolean>`${reviewReplies.seenAt} is null`,
      author: profiles.username,
      authorName: shownName,
      authorPicture: shownPicture,
      seasonNumber: seasons.seasonNumber,
      episodeNumber: episodes.episodeNumber,
      ...titleSummary,
    })
    .from(reviewReplies)
    .innerJoin(reviews, eq(reviews.id, reviewReplies.reviewId))
    .innerJoin(media, eq(media.id, reviews.mediaId))
    .leftJoin(episodes, eq(episodes.id, reviews.episodeId))
    .leftJoin(seasons, eq(seasons.id, episodes.seasonId))
    .leftJoin(profiles, eq(profiles.userId, reviewReplies.userId))
    .where(
      and(
        eq(reviews.userId, userId),
        ne(reviewReplies.userId, userId),
        notBlocked(userId, reviewReplies.userId),
        or(
          isNull(reviewReplies.seenAt),
          gte(reviewReplies.createdAt, new Date(Date.now() - RECENT_MS)),
        ),
      ),
    )
    .orderBy(desc(reviewReplies.createdAt), desc(reviewReplies.id))
    .limit(MAX_REPLY_NEWS);
  return withPages(found);
}

export const reviewsRouter = router({
  save: protectedProcedure
    .input(
      z.object({
        target,
        body: z.string().trim().min(1).max(MAX_REVIEW_LENGTH),
        visibility: z.enum(visibilities).optional(),
        spoiler: z.boolean().optional(),
        rating: ratingValue.optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const ids = await resolveTarget(ctx.db, input.target);
      if (!ids.episodeId) await requireReleased(ctx.db, ids.mediaId);
      const userId = ctx.session.user.id;
      const changes = { body: input.body, visibility: input.visibility, spoiler: input.spoiler };
      return ctx.db.transaction(async (tx) => {
        if (input.rating !== undefined) await saveRating(tx, userId, ids, input.rating);
        else {
          const rated = await tx
            .select({ id: ratings.id })
            .from(ratings)
            .where(
              and(
                eq(ratings.userId, userId),
                eq(ratings.mediaId, ids.mediaId),
                sql`${ratings.episodeId} is not distinct from ${ids.episodeId}`,
              ),
            );
          if (rated.length === 0) {
            throw new TRPCError({
              code: "PRECONDITION_FAILED",
              message: "Rate this title before writing a review",
            });
          }
        }
        const usual = input.visibility ? undefined : await usualVisibility(tx, userId);
        await tx
          .insert(reviews)
          .values({
            userId,
            ...ids,
            body: input.body,
            spoiler: input.spoiler,
            visibility: input.visibility ?? usual ?? "public",
          })
          .onConflictDoUpdate({
            target: [reviews.userId, reviews.mediaId, reviews.episodeId],
            set: { ...changes, updatedAt: new Date() },
          });
        return finish(tx, userId, ids, input.visibility, usual);
      });
    }),

  remove: protectedProcedure.input(z.object({ target })).mutation(async ({ ctx, input }) => {
    await ctx.db
      .delete(reviews)
      .where(and(eq(reviews.userId, ctx.session.user.id), reviewsOf(input.target)));
  }),

  list: protectedProcedure.input(z.object({ target })).query(async ({ ctx, input }) => {
    const viewerId = ctx.session.user.id;

    const followed = viewerId
      ? sql<boolean>`exists (select 1 from ${follows} where ${follows.followerId} = ${viewerId} and ${follows.followedId} = ${reviews.userId})`
      : undefined;
    const [[mine], found] = await Promise.all([
      viewerId
        ? ctx.db
            .select({
              id: reviews.id,
              body: reviews.body,
              spoiler: reviews.spoiler,
              replies: replyCountFor(viewerId),
              ...reactionsTo("reviewId", reviews.id, viewerId),
              visibility: reviews.visibility,
              rating: ratings.value,
              createdAt: reviews.createdAt,
            })
            .from(reviews)
            .leftJoin(ratings, authorsRating)
            .where(and(eq(reviews.userId, viewerId), reviewsOf(input.target)))
        : [],
      ctx.db
        .select({
          id: reviews.id,
          author: profiles.username,
          authorName: shownName,
          authorPicture: shownPicture,
          body: reviews.body,
          spoiler: reviews.spoiler,
          kept: spoilerKeptFrom(viewerId),
          replies: replyCountFor(viewerId),
          ...reactionsTo("reviewId", reviews.id, viewerId),
          rating: ratings.value,
          createdAt: reviews.createdAt,
          following: followed ?? sql<boolean>`false`,
          total: sql<number>`(count(*) over ())::int`,
        })
        .from(reviews)
        .leftJoin(profiles, eq(profiles.userId, reviews.userId))
        .leftJoin(ratings, authorsRating)
        .where(
          and(
            reviewsOf(input.target),
            visibleToOthers(viewerId, reviews.userId, reviews.visibility),
            viewerId ? ne(reviews.userId, viewerId) : undefined,
          ),
        )
        .orderBy(...(followed ? [desc(followed)] : []), desc(reviews.createdAt))
        .limit(MAX_REVIEWS_SHOWN),
    ]);

    return {
      mine: mine ?? null,
      others: found.map(({ total: _total, ...review }) => review),
      count: (found[0]?.total ?? 0) + (mine ? 1 : 0),
    };
  }),

  replies: protectedProcedure
    .input(z.object({ reviewId: z.uuid() }))
    .query(async ({ ctx, input }) => {
      const viewerId = ctx.session.user.id;
      const review = await requireReadableReview(ctx.db, viewerId, input.reviewId);
      const found = await ctx.db
        .select({
          id: reviewReplies.id,
          userId: reviewReplies.userId,
          author: profiles.username,
          authorName: shownName,
          authorPicture: shownPicture,
          body: reviewReplies.body,
          createdAt: reviewReplies.createdAt,
          ...reactionsTo("reviewReplyId", reviewReplies.id, viewerId),
        })
        .from(reviewReplies)
        .leftJoin(profiles, eq(profiles.userId, reviewReplies.userId))
        .where(
          and(eq(reviewReplies.reviewId, review.id), notBlocked(viewerId, reviewReplies.userId)),
        )
        .orderBy(asc(reviewReplies.createdAt), asc(reviewReplies.id))
        .limit(MAX_REPLIES_SHOWN);
      return found.map(({ userId, ...reply }) => ({
        ...reply,
        mine: userId === viewerId,
        canDelete: userId === viewerId || review.userId === viewerId,
      }));
    }),

  reply: protectedProcedure
    .input(z.object({ reviewId: z.uuid(), body: z.string().trim().min(1).max(MAX_REPLY_LENGTH) }))
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const review = await requireReadableReview(ctx.db, userId, input.reviewId);
      await ctx.db.insert(reviewReplies).values({
        reviewId: review.id,
        userId,
        body: input.body,
        seenAt: review.userId === userId ? new Date() : null,
      });
      if (review.userId !== userId) {
        const sender = await senderName(ctx.db, userId);
        queuePush(ctx.later, ctx.db, [review.userId], {
          title: "New reply",
          body: `${sender} replied to your review`,
          path: "/notifications",
        });
      }
    }),

  removeReply: protectedProcedure
    .input(z.object({ id: z.uuid() }))
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const [reply] = await ctx.db
        .select({ id: reviewReplies.id })
        .from(reviewReplies)
        .innerJoin(reviews, eq(reviews.id, reviewReplies.reviewId))
        .where(
          and(
            eq(reviewReplies.id, input.id),
            or(eq(reviewReplies.userId, userId), eq(reviews.userId, userId)),
          ),
        );
      if (!reply) throw new TRPCError({ code: "NOT_FOUND" });
      await ctx.db.delete(reviewReplies).where(eq(reviewReplies.id, reply.id));
    }),

  replyNews: protectedProcedure.query(({ ctx }) => findReplyNews(ctx.db, ctx.session.user.id)),

  markRepliesSeen: protectedProcedure.mutation(async ({ ctx }) => {
    const mine = ctx.db
      .select({ id: reviews.id })
      .from(reviews)
      .where(eq(reviews.userId, ctx.session.user.id));
    await ctx.db
      .update(reviewReplies)
      .set({ seenAt: new Date() })
      .where(and(isNull(reviewReplies.seenAt), sql`${reviewReplies.reviewId} in ${mine}`));
  }),
});
