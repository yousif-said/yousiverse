import { TRPCError } from "@trpc/server";
import type { Database } from "@yousiverse/db";
import { follows, libraryEntries, profiles, ratings, users } from "@yousiverse/db/schema";
import {
  and,
  count,
  desc,
  eq,
  gte,
  inArray,
  isNotNull,
  isNull,
  ne,
  notInArray,
  or,
  sql,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import { listedName, senderName, shownPicture } from "../people";
import { queuePush } from "../push";
import { protectedProcedure, router } from "../trpc";
import { notBlocked } from "../visibility";
import { howMany, profileOf, requireProfileOwner } from "./profiles";

const MAX_PEOPLE_SHOWN = 200;
const MAX_SUGGESTIONS = 12;
const MAX_NEWS = 50;
const RECENT_MS = 30 * 24 * 60 * 60 * 1000;

const publicRatingCount = sql<number>`(select count(*)::int from ${ratings} inner join ${libraryEntries} as entry on entry.media_id = ${ratings.mediaId} and entry.user_id = ${ratings.userId} where ${ratings.userId} = ${profiles.userId} and ${ratings.episodeId} is null and entry.visibility = 'public')`;

const listOf = profileOf.extend({ limit: howMany });

async function people(
  db: Database,
  viewerId: string,
  userId: string,
  side: "followers" | "following",
  limit = MAX_PEOPLE_SHOWN,
) {
  const [theirs, other] =
    side === "followers"
      ? [follows.followedId, follows.followerId]
      : [follows.followerId, follows.followedId];
  const found = await db
    .select({ username: profiles.username, name: listedName, picture: shownPicture })
    .from(follows)
    .leftJoin(profiles, eq(profiles.userId, other))
    .where(and(eq(theirs, userId), notBlocked(viewerId, other)))
    .orderBy(desc(follows.createdAt), desc(follows.id))
    .limit(limit);

  const named = found.flatMap((person) =>
    person.username
      ? { username: person.username, name: person.name, picture: person.picture }
      : [],
  );
  return { people: named, unnamed: found.length - named.length };
}

export function findLatestFollowers(db: Database, userId: string, limit = MAX_NEWS) {
  const back = alias(follows, "back");
  return db
    .select({
      username: profiles.username,
      name: listedName,
      picture: shownPicture,
      at: follows.createdAt,
      isNew: sql<boolean>`${follows.seenAt} is null`,
      isFollowing: sql<boolean>`${back.id} is not null`,
    })
    .from(follows)
    .innerJoin(profiles, eq(profiles.userId, follows.followerId))
    .leftJoin(back, and(eq(back.followerId, userId), eq(back.followedId, follows.followerId)))
    .where(
      and(
        eq(follows.followedId, userId),
        or(isNull(follows.seenAt), gte(follows.createdAt, new Date(Date.now() - RECENT_MS))),
      ),
    )
    .orderBy(desc(follows.createdAt), desc(follows.id))
    .limit(limit);
}

export const followsRouter = router({
  follow: protectedProcedure.input(profileOf).mutation(async ({ ctx, input }) => {
    const followedId = await requireProfileOwner(ctx.db, input.username, ctx.session.user.id);
    const followerId = ctx.session.user.id;
    if (followedId === followerId) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "You can't follow yourself" });
    }
    const inserted = await ctx.db
      .insert(follows)
      .values({ followerId, followedId })
      .onConflictDoNothing()
      .returning({ id: follows.id });
    if (inserted.length > 0) {
      const sender = await senderName(ctx.db, followerId);
      queuePush(ctx.later, ctx.db, [followedId], {
        title: "New follower",
        body: `${sender} started following you`,
        path: "/notifications",
      });
    }
  }),

  unfollow: protectedProcedure.input(profileOf).mutation(async ({ ctx, input }) => {
    const followedId = await requireProfileOwner(ctx.db, input.username, ctx.session.user.id);
    await ctx.db
      .delete(follows)
      .where(and(eq(follows.followerId, ctx.session.user.id), eq(follows.followedId, followedId)));
  }),

  followers: protectedProcedure.input(listOf).query(async ({ ctx, input }) => {
    const userId = await requireProfileOwner(ctx.db, input.username, ctx.session.user.id);
    return people(ctx.db, ctx.session.user.id, userId, "followers", input.limit);
  }),

  following: protectedProcedure.input(listOf).query(async ({ ctx, input }) => {
    const userId = await requireProfileOwner(ctx.db, input.username, ctx.session.user.id);
    return people(ctx.db, ctx.session.user.id, userId, "following", input.limit);
  }),

  news: protectedProcedure.query(({ ctx }) => findLatestFollowers(ctx.db, ctx.session.user.id)),

  markSeen: protectedProcedure.mutation(async ({ ctx }) => {
    await ctx.db
      .update(follows)
      .set({ seenAt: new Date() })
      .where(and(eq(follows.followedId, ctx.session.user.id), isNull(follows.seenAt)));
  }),

  mine: protectedProcedure
    .input(z.object({ limit: howMany, friends: z.boolean().optional() }).optional())
    .query(({ ctx, input }) => {
      const viewerId = ctx.session.user.id;
      const back = alias(follows, "back");
      return ctx.db
        .select({
          username: profiles.username,
          name: listedName,
          picture: shownPicture,
          followsYou: sql<boolean>`${back.id} is not null`,
        })
        .from(follows)
        .innerJoin(profiles, eq(profiles.userId, follows.followedId))
        .leftJoin(back, and(eq(back.followerId, follows.followedId), eq(back.followedId, viewerId)))
        .where(
          and(
            eq(follows.followerId, viewerId),
            notBlocked(viewerId, follows.followedId),
            input?.friends ? isNotNull(back.id) : undefined,
          ),
        )
        .orderBy(desc(follows.createdAt))
        .limit(input?.limit ?? MAX_PEOPLE_SHOWN);
    }),

  counts: protectedProcedure.query(async ({ ctx }) => {
    const viewerId = ctx.session.user.id;
    const back = alias(follows, "back");
    const [[mine], followers] = await Promise.all([
      ctx.db
        .select({ following: count(), friends: count(back.id) })
        .from(follows)
        .innerJoin(profiles, eq(profiles.userId, follows.followedId))
        .leftJoin(back, and(eq(back.followerId, follows.followedId), eq(back.followedId, viewerId)))
        .where(eq(follows.followerId, viewerId)),
      ctx.db.$count(
        follows,
        and(eq(follows.followedId, viewerId), notBlocked(viewerId, follows.followerId)),
      ),
    ]);
    return { friends: mine?.friends ?? 0, following: mine?.following ?? 0, followers };
  }),

  suggestions: protectedProcedure.query(async ({ ctx }) => {
    const viewerId = ctx.session.user.id;
    const followed = ctx.db
      .select({ id: follows.followedId })
      .from(follows)
      .where(eq(follows.followerId, viewerId));
    const person = { username: profiles.username, name: listedName, picture: shownPicture };

    const [followers, followedByFollowed, activeOverlap] = await Promise.all([
      ctx.db
        .select(person)
        .from(follows)
        .innerJoin(profiles, eq(profiles.userId, follows.followerId))
        .where(
          and(
            eq(follows.followedId, viewerId),
            notInArray(follows.followerId, followed),
            notBlocked(viewerId, follows.followerId),
          ),
        )
        .orderBy(desc(follows.createdAt))
        .limit(MAX_SUGGESTIONS),
      ctx.db
        .select(person)
        .from(follows)
        .innerJoin(profiles, eq(profiles.userId, follows.followedId))
        .where(
          and(
            inArray(follows.followerId, followed),
            ne(follows.followedId, viewerId),
            notInArray(follows.followedId, followed),
            notBlocked(viewerId, follows.followedId),
          ),
        )
        .groupBy(profiles.userId)
        .orderBy(desc(count()), profiles.username)
        .limit(MAX_SUGGESTIONS * 2),
      ctx.db
        .select({
          ...person,
          sharedCount: sql<number>`(select count(*)::int from ${libraryEntries} as theirs inner join ${libraryEntries} as mine on mine.media_id = theirs.media_id and mine.user_id = ${viewerId} where theirs.user_id = ${profiles.userId} and theirs.visibility = 'public')`,
          ratingCount: publicRatingCount,
        })
        .from(profiles)
        // Joined so that Drizzle writes the table before each column, which the counts inside need.
        .innerJoin(users, eq(users.id, profiles.userId))
        .where(
          and(
            ne(profiles.userId, viewerId),
            notInArray(profiles.userId, followed),
            notBlocked(viewerId, profiles.userId),
            sql`exists (select 1 from ${libraryEntries} where ${libraryEntries.userId} = ${profiles.userId} and ${libraryEntries.visibility} = 'public')`,
          ),
        )
        .orderBy(
          sql`(select count(*) from ${libraryEntries} as theirs inner join ${libraryEntries} as mine on mine.media_id = theirs.media_id and mine.user_id = ${viewerId} where theirs.user_id = ${profiles.userId} and theirs.visibility = 'public') desc`,
          desc(publicRatingCount),
          profiles.username,
        )
        .limit(MAX_SUGGESTIONS * 2),
    ]);

    const statsByName = new Map(
      activeOverlap.map((entry) => [
        entry.username,
        { sharedCount: entry.sharedCount, ratingCount: entry.ratingCount },
      ]),
    );
    const seen = new Set<string>();
    const results: {
      username: string;
      name: string | null;
      picture: string | null;
      followsYou: boolean;
      sharedCount: number;
      ratingCount: number;
    }[] = [];

    for (const follower of followers) {
      if (seen.has(follower.username)) continue;
      seen.add(follower.username);
      const stats = statsByName.get(follower.username);
      results.push({
        ...follower,
        followsYou: true,
        sharedCount: stats?.sharedCount ?? 0,
        ratingCount: stats?.ratingCount ?? 0,
      });
    }
    for (const other of followedByFollowed) {
      if (seen.has(other.username)) continue;
      seen.add(other.username);
      const stats = statsByName.get(other.username);
      results.push({
        ...other,
        followsYou: false,
        sharedCount: stats?.sharedCount ?? 0,
        ratingCount: stats?.ratingCount ?? 0,
      });
    }
    for (const active of activeOverlap) {
      if (seen.has(active.username)) continue;
      seen.add(active.username);
      results.push({
        username: active.username,
        name: active.name,
        picture: active.picture,
        followsYou: false,
        sharedCount: active.sharedCount,
        ratingCount: active.ratingCount,
      });
    }

    return results.slice(0, MAX_SUGGESTIONS);
  }),
});
