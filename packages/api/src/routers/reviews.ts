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
import { shownName, shownPicture } from "../people";
import { finish, MAX_REVIEW_LENGTH, ratingValue, saveRating, usualVisibility } from "../saving";
import { spoilerKeptFrom } from "../spoilers";
import { resolveTarget, type Target, target } from "../targets";
import { titleSummary, withPages } from "../titles";
import { protectedProcedure, router } from "../trpc";
import { notBlocked, visibleToOthers } from "../visibility";

const MAX_REVIEWS_SHOWN = 50;
/** The longest reply kept, in characters, and the most shown under one review. */
export const MAX_REPLY_LENGTH = 1000;
const MAX_REPLIES_SHOWN = 100;
/** How far back the notifications page lists replies the person has already been shown. */
const RECENT_MS = 14 * 24 * 60 * 60 * 1000;
const MAX_REPLY_NEWS = 30;

/** How many replies a review has that this viewer may read. */
const replyCountFor = (viewerId: string) =>
  sql<number>`(select count(*)::int from ${reviewReplies} where ${reviewReplies.reviewId} = ${reviews.id} and ${notBlocked(viewerId, reviewReplies.userId)})`;

/**
 * The review, for someone who may read it: its author, or anyone its visibility lets in. Anyone
 * else, a blocked person included, is told there is no such review.
 */
async function requireReadableReview(db: Database, viewerId: string, reviewId: string) {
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

/** Reviews of a whole title leave out reviews of its episodes. */
function reviewsOf(target: Target) {
  return "episodeId" in target
    ? eq(reviews.episodeId, target.episodeId)
    : and(eq(reviews.mediaId, target.mediaId), isNull(reviews.episodeId));
}

/** Joins a review to its author's rating of the same title or episode. */
const authorsRating = and(
  eq(ratings.userId, reviews.userId),
  eq(ratings.mediaId, reviews.mediaId),
  sql`${ratings.episodeId} is not distinct from ${reviews.episodeId}`,
);

/**
 * What other people replied under a person's reviews: anything they have not been shown
 * (`isNew`), and what came in the last two weeks, newest first, each with the title the review
 * is about.
 */
export async function findReplyNews(db: Database, userId: string) {
  const found = await db
    .select({
      id: reviewReplies.id,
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
  /**
   * Writes or rewrites the signed-in person's review. Leaving out `visibility` keeps it as is.
   *
   * Like a rating, a review means they are done with it: it is saved only with a rating, sent
   * along or given before (PRECONDITION_FAILED without either), and it finishes the title or
   * marks the episode watched. `finished` and `watched` say whether this review did that.
   */
  save: protectedProcedure
    .input(
      z.object({
        target,
        body: z.string().trim().min(1).max(MAX_REVIEW_LENGTH),
        visibility: z.enum(visibilities).optional(),
        /** Whether it gives the story away. Leaving it out keeps it as is. */
        spoiler: z.boolean().optional(),
        /** Their rating in quarter points, when they have just given or changed it. */
        rating: ratingValue.optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const ids = await resolveTarget(ctx.db, input.target);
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
              message: "Rate it to review it.",
            });
          }
        }
        await tx
          .insert(reviews)
          .values({
            userId,
            ...ids,
            body: input.body,
            spoiler: input.spoiler,
            visibility: input.visibility ?? (await usualVisibility(tx, userId)),
          })
          .onConflictDoUpdate({
            target: [reviews.userId, reviews.mediaId, reviews.episodeId],
            set: { ...changes, updatedAt: new Date() },
          });
        return finish(tx, userId, ids, input.visibility);
      });
    }),

  remove: protectedProcedure.input(z.object({ target })).mutation(async ({ ctx, input }) => {
    await ctx.db
      .delete(reviews)
      .where(and(eq(reviews.userId, ctx.session.user.id), reviewsOf(input.target)));
  }),

  /**
   * The reviews of a title or an episode that the asking person may read. `mine` is their own,
   * whoever else can see it. `others` are public reviews and friends-only ones by their
   * friends: people they follow first, and the newest first among those and among the rest. A
   * private review is never returned to anyone but its author. `count` is how many there are
   * to read, their own included, which can be more than `others` holds. A review marked as a
   * spoiler says so (`spoiler`), and `kept` when its words wait for this reader to ask for them.
   */
  list: protectedProcedure.input(z.object({ target })).query(async ({ ctx, input }) => {
    const viewerId = ctx.session.user.id;

    // A visitor follows nobody, and Postgres will not order by a constant.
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
              visibility: reviews.visibility,
              // Their own rating of the same title or episode, in quarter points.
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
          // Null when the author has not chosen a username.
          author: profiles.username,
          authorName: shownName,
          authorPicture: shownPicture,
          body: reviews.body,
          spoiler: reviews.spoiler,
          kept: spoilerKeptFrom(viewerId),
          replies: replyCountFor(viewerId),
          // The author's rating of the same title or episode, in quarter points.
          rating: ratings.value,
          createdAt: reviews.createdAt,
          /** Whether the asking person follows the author. */
          following: followed ?? sql<boolean>`false`,
          // Counted before the limit, so it covers the reviews left out too.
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

  /**
   * The replies under a review, oldest first, for anyone who may read the review. A reply by
   * someone the reader has blocked, or who blocked them, is left out. `canDelete` is true for
   * the reply's writer and for the review's author.
   */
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

  /** Replies to a review the signed-in person may read. Its author is told, unless it is theirs. */
  reply: protectedProcedure
    .input(z.object({ reviewId: z.uuid(), body: z.string().trim().min(1).max(MAX_REPLY_LENGTH) }))
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const review = await requireReadableReview(ctx.db, userId, input.reviewId);
      await ctx.db.insert(reviewReplies).values({
        reviewId: review.id,
        userId,
        body: input.body,
        // The author has nothing to be told about their own reply.
        seenAt: review.userId === userId ? new Date() : null,
      });
    }),

  /** Deletes a reply: its writer can, and so can the author of the review it is under. */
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

  /** What other people replied under the signed-in person's reviews: see `findReplyNews`. */
  replyNews: protectedProcedure.query(({ ctx }) => findReplyNews(ctx.db, ctx.session.user.id)),

  /** Records that the signed-in person has been shown the replies under their reviews. */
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
