import { TRPCError } from "@trpc/server";
import type { Database } from "@yousiverse/db";
import { follows, profiles, users } from "@yousiverse/db/schema";
import { and, count, desc, eq, gte, inArray, isNull, ne, notInArray, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import { shownPicture } from "../people";
import { protectedProcedure, router } from "../trpc";
import { notBlocked } from "../visibility";
import { howMany, profileOf, requireProfileOwner } from "./profiles";

const MAX_PEOPLE_SHOWN = 200;
const MAX_SUGGESTIONS = 6;
const MAX_NEWS = 50;
/** How long a follower stays listed on the alerts page after being seen there. */
const RECENT_MS = 30 * 24 * 60 * 60 * 1000;

const listOf = profileOf.extend({ limit: howMany });

/**
 * The people on one side of a person's follows, most recent first. Only people with a username
 * are named; `unnamed` counts the rest.
 */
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
    .select({ username: profiles.username, name: users.name, picture: shownPicture })
    .from(follows)
    .innerJoin(users, eq(users.id, other))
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

/** A person's followers who are news to them or recent, most recent first. */
export function findLatestFollowers(db: Database, userId: string, limit = MAX_NEWS) {
  const back = alias(follows, "back");
  return db
    .select({
      username: profiles.username,
      name: users.name,
      picture: shownPicture,
      at: follows.createdAt,
      /** True until the person has been shown this follower on their alerts page. */
      isNew: sql<boolean>`${follows.seenAt} is null`,
      isFollowing: sql<boolean>`${back.id} is not null`,
    })
    .from(follows)
    .innerJoin(users, eq(users.id, follows.followerId))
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
  /** Starts following the person with this username. Following twice changes nothing. */
  follow: protectedProcedure.input(profileOf).mutation(async ({ ctx, input }) => {
    const followedId = await requireProfileOwner(ctx.db, input.username, ctx.session.user.id);
    const followerId = ctx.session.user.id;
    if (followedId === followerId) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "You cannot follow yourself." });
    }
    await ctx.db.insert(follows).values({ followerId, followedId }).onConflictDoNothing();
  }),

  unfollow: protectedProcedure.input(profileOf).mutation(async ({ ctx, input }) => {
    const followedId = await requireProfileOwner(ctx.db, input.username, ctx.session.user.id);
    await ctx.db
      .delete(follows)
      .where(and(eq(follows.followerId, ctx.session.user.id), eq(follows.followedId, followedId)));
  }),

  /** Who follows a person. */
  followers: protectedProcedure.input(listOf).query(async ({ ctx, input }) => {
    const userId = await requireProfileOwner(ctx.db, input.username, ctx.session.user.id);
    return people(ctx.db, ctx.session.user.id, userId, "followers", input.limit);
  }),

  /** Who a person follows. */
  following: protectedProcedure.input(listOf).query(async ({ ctx, input }) => {
    const userId = await requireProfileOwner(ctx.db, input.username, ctx.session.user.id);
    return people(ctx.db, ctx.session.user.id, userId, "following", input.limit);
  }),

  /**
   * The signed-in person's latest followers: anyone not yet shown to them (`isNew`), and
   * everyone from the last month, most recent first. Each says whether the person already
   * follows them back.
   */
  news: protectedProcedure.query(({ ctx }) => findLatestFollowers(ctx.db, ctx.session.user.id)),

  /** Marks the signed-in person's new followers as shown to them. */
  markSeen: protectedProcedure.mutation(async ({ ctx }) => {
    await ctx.db
      .update(follows)
      .set({ seenAt: new Date() })
      .where(and(eq(follows.followedId, ctx.session.user.id), isNull(follows.seenAt)));
  }),

  /**
   * The people the signed-in person follows, most recent first, each saying whether they follow
   * back (which makes the two friends).
   */
  mine: protectedProcedure
    .input(z.object({ limit: z.number().int().min(1).max(MAX_PEOPLE_SHOWN) }).optional())
    .query(({ ctx, input }) => {
      const viewerId = ctx.session.user.id;
      const back = alias(follows, "back");
      return ctx.db
        .select({
          username: profiles.username,
          name: users.name,
          picture: shownPicture,
          followsYou: sql<boolean>`${back.id} is not null`,
        })
        .from(follows)
        .innerJoin(users, eq(users.id, follows.followedId))
        .innerJoin(profiles, eq(profiles.userId, follows.followedId))
        .leftJoin(back, and(eq(back.followerId, follows.followedId), eq(back.followedId, viewerId)))
        .where(eq(follows.followerId, viewerId))
        .orderBy(desc(follows.createdAt))
        .limit(input?.limit ?? MAX_PEOPLE_SHOWN);
    }),

  /**
   * People the signed-in person might follow and does not yet: first those who follow them,
   * then those followed by the people they follow, the most followed among them first. Who
   * follows whom is public, so this tells the viewer nothing a profile would not.
   */
  suggestions: protectedProcedure.query(async ({ ctx }) => {
    const viewerId = ctx.session.user.id;
    const followed = ctx.db
      .select({ id: follows.followedId })
      .from(follows)
      .where(eq(follows.followerId, viewerId));
    const person = { username: profiles.username, name: users.name, picture: shownPicture };

    const [followers, followedByFollowed] = await Promise.all([
      ctx.db
        .select(person)
        .from(follows)
        .innerJoin(users, eq(users.id, follows.followerId))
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
        .innerJoin(users, eq(users.id, follows.followedId))
        .innerJoin(profiles, eq(profiles.userId, follows.followedId))
        .where(
          and(
            inArray(follows.followerId, followed),
            ne(follows.followedId, viewerId),
            notInArray(follows.followedId, followed),
            notBlocked(viewerId, follows.followedId),
          ),
        )
        // Grouped by the two keys, so everything selected from either row may be.
        .groupBy(profiles.userId, users.id)
        .orderBy(desc(count()), profiles.username)
        // Some of these may also follow the viewer, and are then listed once, as followers.
        .limit(MAX_SUGGESTIONS * 2),
    ]);

    const alreadyListed = new Set(followers.map((follower) => follower.username));
    return [
      ...followers.map((follower) => ({ ...follower, followsYou: true })),
      ...followedByFollowed
        .filter((other) => !alreadyListed.has(other.username))
        .map((other) => ({ ...other, followsYou: false })),
    ].slice(0, MAX_SUGGESTIONS);
  }),
});
