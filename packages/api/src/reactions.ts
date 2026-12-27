import type { Database } from "@yousiverse/db";
import {
  clubMembers,
  clubReplies,
  clubs,
  clubThreads,
  episodes,
  media,
  reactions,
  reviewReplies,
  reviews,
  seasons,
} from "@yousiverse/db/schema";
import { and, eq, gte, isNotNull, isNull, or, type SQL, sql } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { shownClubPicture } from "./people";
import { titleSummary, withPages } from "./titles";
import { notBlocked } from "./visibility";

export type ReactionSubject = "reviewId" | "reviewReplyId" | "clubThreadId" | "clubReplyId";

/** How many liked and disliked one thing, and what the viewer chose. Never who. */
export function reactionsTo(subject: ReactionSubject, id: AnyPgColumn, viewerId: string) {
  const given = sql`${reactions[subject]} = ${id}`;
  return {
    likes: sql<number>`(select count(*)::int from ${reactions} where ${given} and ${reactions.liked})`,
    dislikes: sql<number>`(select count(*)::int from ${reactions} where ${given} and not ${reactions.liked})`,
    liked: sql<
      boolean | null
    >`(select ${reactions.liked} from ${reactions} where ${given} and ${reactions.userId} = ${viewerId})`,
  };
}

const RECENT_MS = 14 * 24 * 60 * 60 * 1000;
const MAX_LIKE_NEWS = 30;

/** A reaction to something this person wrote, in a club only while they are still a member of it. */
export function toTheirWriting(userId: string): SQL {
  const member = sql`inner join ${clubMembers} on ${clubMembers.clubId} = ${clubThreads.clubId} and ${clubMembers.userId} = ${userId}`;
  return sql`${reactions.recipientId} = ${userId} and (
    exists (select 1 from ${reviews} where ${reviews.id} = ${reactions.reviewId} and ${reviews.userId} = ${userId})
    or exists (select 1 from ${reviewReplies} where ${reviewReplies.id} = ${reactions.reviewReplyId} and ${reviewReplies.userId} = ${userId})
    or exists (select 1 from ${clubThreads} ${member} where ${clubThreads.id} = ${reactions.clubThreadId} and ${clubThreads.authorId} = ${userId})
    or exists (select 1 from ${clubReplies} inner join ${clubThreads} on ${clubThreads.id} = ${clubReplies.threadId} ${member} where ${clubReplies.id} = ${reactions.clubReplyId} and ${clubReplies.authorId} = ${userId})
  )`;
}

/** A like its writer has not seen yet. Dislikes are counted where the writing is shown and never announced. */
export const newLikeFor = (userId: string): SQL =>
  sql`${reactions.liked} and ${reactions.seenAt} is null and ${notBlocked(userId, reactions.userId)} and ${toTheirWriting(userId)}`;

const counts = {
  likes: sql<number>`count(*)::int`,
  newLikes: sql<number>`(count(*) filter (where ${reactions.seenAt} is null))::int`,
  latestAt: sql<Date>`max(${reactions.createdAt})`.mapWith(reactions.createdAt),
};

/** What this person wrote that was liked lately: how many, never by whom. */
export async function findLikeNews(db: Database, userId: string) {
  const lately = (subject: ReactionSubject) =>
    and(
      isNotNull(reactions[subject]),
      reactions.liked,
      notBlocked(userId, reactions.userId),
      toTheirWriting(userId),
      or(isNull(reactions.seenAt), gte(reactions.createdAt, new Date(Date.now() - RECENT_MS))),
    );
  const place = {
    seasonNumber: seasons.seasonNumber,
    episodeNumber: episodes.episodeNumber,
    ...titleSummary,
  };
  const thread = {
    threadId: clubThreads.id,
    threadTitle: clubThreads.title,
    clubId: clubs.id,
    clubName: clubs.name,
    clubMediaTypes: clubs.mediaTypes,
    clubPicture: shownClubPicture,
  };
  const [onReviews, onReplies, onDiscussions, onPosts] = await Promise.all([
    db
      .select({ id: reviews.id, ...counts, ...place })
      .from(reactions)
      .innerJoin(reviews, eq(reviews.id, reactions.reviewId))
      .innerJoin(media, eq(media.id, reviews.mediaId))
      .leftJoin(episodes, eq(episodes.id, reviews.episodeId))
      .leftJoin(seasons, eq(seasons.id, episodes.seasonId))
      .where(lately("reviewId"))
      .groupBy(reviews.id, media.id, episodes.id, seasons.id),
    db
      .select({
        id: reviewReplies.id,
        reviewId: reviews.id,
        words: reviewReplies.body,
        ...counts,
        ...place,
      })
      .from(reactions)
      .innerJoin(reviewReplies, eq(reviewReplies.id, reactions.reviewReplyId))
      .innerJoin(reviews, eq(reviews.id, reviewReplies.reviewId))
      .innerJoin(media, eq(media.id, reviews.mediaId))
      .leftJoin(episodes, eq(episodes.id, reviews.episodeId))
      .leftJoin(seasons, eq(seasons.id, episodes.seasonId))
      .where(lately("reviewReplyId"))
      .groupBy(reviewReplies.id, reviews.id, media.id, episodes.id, seasons.id),
    db
      .select({ id: clubThreads.id, ...counts, ...thread })
      .from(reactions)
      .innerJoin(clubThreads, eq(clubThreads.id, reactions.clubThreadId))
      .innerJoin(clubs, eq(clubs.id, clubThreads.clubId))
      .where(lately("clubThreadId"))
      .groupBy(clubThreads.id, clubs.id),
    db
      .select({ id: clubReplies.id, words: clubReplies.body, ...counts, ...thread })
      .from(reactions)
      .innerJoin(clubReplies, eq(clubReplies.id, reactions.clubReplyId))
      .innerJoin(clubThreads, eq(clubThreads.id, clubReplies.threadId))
      .innerJoin(clubs, eq(clubs.id, clubThreads.clubId))
      .where(lately("clubReplyId"))
      .groupBy(clubReplies.id, clubThreads.id, clubs.id),
  ]);
  return [
    ...withPages(onReviews).map((row) => ({ kind: "review" as const, reviewId: row.id, ...row })),
    ...withPages(onReplies).map((row) => ({ kind: "reply" as const, ...row })),
    ...onDiscussions.map((row) => ({ kind: "discussion" as const, ...row })),
    ...onPosts.map((row) => ({ kind: "post" as const, ...row })),
  ]
    .sort((a, b) => b.latestAt.getTime() - a.latestAt.getTime())
    .slice(0, MAX_LIKE_NEWS);
}
