import { TRPCError } from "@trpc/server";
import type { Database } from "@yousiverse/db";
import {
  clubMembers,
  clubs,
  episodes,
  follows,
  libraryEntries,
  libraryStatuses,
  lists,
  MAX_RATING,
  media,
  mediaTypes,
  type PictureKind,
  profiles,
  ratings,
  reviews,
  seasons,
  sentEmails,
  users,
  type Visibility,
  visibilities,
} from "@yousiverse/db/schema";
import {
  and,
  asc,
  count,
  desc,
  eq,
  ilike,
  inArray,
  isNotNull,
  isNull,
  ne,
  or,
  type SQL,
  sql,
} from "drizzle-orm";
import { type AnyPgColumn, alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import { containing } from "../containing";
import { DRAWINGS } from "../drawings";
import { exportOf } from "../export";
import { shownPicture } from "../people";
import {
  canUploadPictures,
  forgetUpload,
  MAX_PICTURE_BYTES,
  setPicture,
  uploadPicture,
} from "../pictures";
import { hasPage, titleSummary, withPages } from "../titles";
import { protectedProcedure, router } from "../trpc";
import { notBlocked, visibleFrom } from "../visibility";
import { summaryFields as clubSummary, withTileDetails } from "./clubs";
import { itemCount, withArtwork } from "./lists";

const MAX_REVIEWS_SHOWN = 50;
const MAX_ENTRIES_SHOWN = 3000;
const MAX_PEOPLE_FOUND = 12;
const MAX_PEOPLE_ASKED = 200;
const MAX_POSTERS_OFFERED = 48;
const HIGHEST_RATED_SHOWN = 10;
/** Ratings are grouped by half point for charts: 0, 0.5, 1 ... 10. */
const HALF_POINTS = MAX_RATING / 2 + 1;

/**
 * What a profile shows the viewer of its owner's content. On their own profile a person sees
 * everything of theirs, or only what everyone sees once they ask to see it as others do.
 */
async function shownOnProfile(
  db: Database,
  viewerId: string,
  ownerId: string,
  visibility: AnyPgColumn,
  asOthers?: boolean,
): Promise<SQL> {
  if (viewerId === ownerId) return asOthers ? eq(visibility, "public") : sql`true`;
  return visibleFrom(db, viewerId, ownerId, visibility);
}

/**
 * Which of a person's reviews their profile shows the viewer: those the viewer may see, of titles
 * with a page to link to. Needs `media` joined on the review. The count and the list both use it,
 * so they agree.
 */
async function reviewsShown(db: Database, viewerId: string, userId: string, asOthers?: boolean) {
  return and(
    eq(reviews.userId, userId),
    await shownOnProfile(db, viewerId, userId, reviews.visibility, asOthers),
    isNotNull(media.providerId),
  );
}

/** Two people's taste is compared only once they have both rated this many of the same titles. */
export const MIN_SHARED_RATINGS = 3;
/**
 * How fast agreement falls as two people's ratings drift apart. Rating everything the same is
 * 100%; sitting one point out of ten apart on average is 74%; nearly four points apart is 0%.
 */
const MATCH_FALLOFF = 260;
/** Both people loved a title when each gave it at least 8.5. */
const LOVED_FROM = 34;
const BOTH_LOVED_SHOWN = 5;

/** 3 to 20 lowercase letters, digits, or underscores. Capitals are lowered, not rejected. */
const username = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_]{3,20}$/);

/**
 * Which of a person's clubs a profile names to the viewer: public ones, and invite-only ones
 * the viewer is a member of too. On their own profile a person sees them all, or only the
 * public ones once they ask to see it as others do.
 */
function clubsShown(viewerId: string, ownerId: string, asOthers?: boolean): SQL {
  const isPublic = eq(clubs.access, "public");
  if (viewerId === ownerId) return asOthers ? isPublic : sql`true`;
  // Written out with table names: the query this sits in already joins "club_members".
  const viewerIsMember = sql`exists (select 1 from "club_members" as "viewer_clubs" where "viewer_clubs"."club_id" = "clubs"."id" and "viewer_clubs"."user_id" = ${viewerId})`;
  return or(isPublic, viewerIsMember) as SQL;
}

/** Finds whose profile a username names. Capitals in the address do not matter. */
export async function requireProfileOwner(
  db: Database,
  name: string,
  /** Who is asking. Someone who blocked this person, or was blocked by them, finds nobody. */
  viewerId: string | undefined,
): Promise<string> {
  // A block is checked in the same query: across one, nobody is found.
  const [profile] = await db
    .select({ userId: profiles.userId })
    .from(profiles)
    .where(and(eq(profiles.username, name.toLowerCase()), notBlocked(viewerId, profiles.userId)));
  if (!profile) throw new TRPCError({ code: "NOT_FOUND" });
  return profile.userId;
}

// Looser than `username`: any text is looked up, and text that is no username is simply not found.
export const profileOf = z.object({ username: z.string().max(100) });
/** A profile's content. `asOthers` shows its owner only what everyone sees; it changes nothing for anyone else. */
const profileSeen = profileOf.extend({ asOthers: z.boolean().optional() });
/**
 * How many rows of a long list to return. A page asks for one more than it shows, which tells
 * it whether to offer "Show more".
 */
export const howMany = z.number().int().min(1).max(3001).optional();

type RatingColumns = Record<"userId" | "mediaId" | "episodeId", AnyPgColumn>;

/** Joins a person's rating of the whole title to their library entry for it. */
const ratingOfEntry = (rated: RatingColumns) =>
  and(
    eq(rated.userId, libraryEntries.userId),
    eq(rated.mediaId, libraryEntries.mediaId),
    isNull(rated.episodeId),
  );

export const profilesRouter = router({
  /** A person's public profile. */
  get: protectedProcedure.input(profileOf).query(async ({ ctx, input }) => {
    const userId = await requireProfileOwner(ctx.db, input.username, ctx.session.user.id);
    const [found] = await ctx.db
      .select({
        username: profiles.username,
        name: users.name,
        joinedAt: users.createdAt,
        picture: shownPicture,
        /** Who they usually share with, so their profile can say when that is not everyone. */
        keepsTo: sql<Visibility>`coalesce(${profiles.defaultVisibility}, 'public')`,
        posterType: media.type,
        posterProviderId: media.providerId,
        posterTitle: media.title,
      })
      .from(profiles)
      .innerJoin(users, eq(users.id, profiles.userId))
      .leftJoin(
        media,
        and(eq(profiles.pictureKind, "poster"), eq(media.id, profiles.pictureMediaId)),
      )
      .where(eq(profiles.userId, userId));
    if (!found) throw new TRPCError({ code: "NOT_FOUND" });
    const { posterType, posterProviderId, posterTitle, ...profile } = found;

    const viewerId = ctx.session.user.id;
    const isOwner = userId === viewerId;
    const follow = (followerId: string, followedId: string) =>
      ctx.db
        .select({ id: follows.id })
        .from(follows)
        .where(and(eq(follows.followerId, followerId), eq(follows.followedId, followedId)));
    const [[followers], [following], [viewerFollows], [followsViewer]] = await Promise.all([
      ctx.db.select({ count: count() }).from(follows).where(eq(follows.followedId, userId)),
      ctx.db.select({ count: count() }).from(follows).where(eq(follows.followerId, userId)),
      viewerId && !isOwner ? follow(viewerId, userId) : [],
      viewerId && !isOwner ? follow(userId, viewerId) : [],
    ]);
    return {
      ...profile,
      /** The title whose poster is their picture, for saying so beside it. */
      pictureFrom:
        posterType && posterProviderId && posterTitle
          ? { type: posterType, providerId: posterProviderId, title: posterTitle }
          : null,
      isOwner,
      followerCount: followers?.count ?? 0,
      followingCount: following?.count ?? 0,
      /** Whether the signed-in person follows this one, and the other way round. */
      isFollowing: Boolean(viewerFollows),
      followsYou: Boolean(followsViewer),
    };
  }),

  /** People whose username or display name contains the text, for finding someone to follow. */
  search: protectedProcedure
    .input(z.object({ query: z.string().trim().min(1).max(50) }))
    .query(({ ctx, input }) => {
      const pattern = containing(input.query);
      return ctx.db
        .select({ username: profiles.username, name: users.name, picture: shownPicture })
        .from(profiles)
        .innerJoin(users, eq(users.id, profiles.userId))
        .where(
          and(
            or(ilike(profiles.username, pattern), ilike(users.name, pattern)),
            notBlocked(ctx.session.user.id, profiles.userId),
          ),
        )
        .orderBy(profiles.username)
        .limit(MAX_PEOPLE_FOUND);
    }),

  /**
   * The part of a person's library the viewer may see, the titles they rated highest first:
   * public entries, plus friends-only ones for a friend. Private entries are left out for
   * everyone, and the owner sees their own profile as the public does. Each entry carries the
   * person's own rating of the title, in quarter points.
   */
  library: protectedProcedure
    .input(
      profileSeen.extend({
        type: z.enum(mediaTypes).optional(),
        status: z.enum(libraryStatuses).optional(),
        limit: howMany,
      }),
    )
    .query(async ({ ctx, input }) => {
      const userId = await requireProfileOwner(ctx.db, input.username, ctx.session.user.id);
      const entries = await ctx.db
        .select({ ...titleSummary, status: libraryEntries.status, rating: ratings.value })
        .from(libraryEntries)
        .innerJoin(media, eq(media.id, libraryEntries.mediaId))
        .leftJoin(ratings, ratingOfEntry(ratings))
        .where(
          and(
            eq(libraryEntries.userId, userId),
            await shownOnProfile(
              ctx.db,
              ctx.session.user.id,
              userId,
              libraryEntries.visibility,
              input.asOthers,
            ),
            hasPage,
            input.type && eq(media.type, input.type),
            input.status && eq(libraryEntries.status, input.status),
          ),
        )
        .orderBy(sql`${ratings.value} desc nulls last`, desc(libraryEntries.updatedAt), media.title)
        .limit(input.limit ?? MAX_ENTRIES_SHOWN);
      return withPages(entries);
    }),

  /**
   * A person's taste in numbers, from the part of their library the viewer may see: how many
   * titles of each medium and what they rate them on average, how their ratings spread over
   * the half points from 0 to 10, and the titles they rated highest. A rating counts only
   * where the library entry for its title is visible to the viewer. Averages are in quarter
   * points. Also how many reviews, lists, and clubs of theirs the viewer may see.
   */
  stats: protectedProcedure.input(profileSeen).query(async ({ ctx, input }) => {
    const userId = await requireProfileOwner(ctx.db, input.username, ctx.session.user.id);
    const viewerId = ctx.session.user.id;
    const [visibleEntry, shownReviews, visibleList] = await Promise.all([
      shownOnProfile(ctx.db, viewerId, userId, libraryEntries.visibility, input.asOthers),
      reviewsShown(ctx.db, viewerId, userId, input.asOthers),
      shownOnProfile(ctx.db, viewerId, userId, lists.visibility, input.asOthers),
    ]);
    const theirEntries = and(eq(libraryEntries.userId, userId), visibleEntry, hasPage);
    const halfPoint = sql<number>`floor(${ratings.value} / 2.0)::int`;

    const [byType, spread, highestRated, reviewCount, listCount, clubCount] = await Promise.all([
      ctx.db
        .select({
          type: media.type,
          titles: count(),
          rated: count(ratings.id),
          points: sql<number>`coalesce(sum(${ratings.value}), 0)::int`,
        })
        .from(libraryEntries)
        .innerJoin(media, eq(media.id, libraryEntries.mediaId))
        .leftJoin(ratings, ratingOfEntry(ratings))
        .where(theirEntries)
        .groupBy(media.type),
      ctx.db
        .select({ halfPoint, count: count() })
        .from(libraryEntries)
        .innerJoin(media, eq(media.id, libraryEntries.mediaId))
        .innerJoin(ratings, ratingOfEntry(ratings))
        .where(theirEntries)
        .groupBy(halfPoint),
      ctx.db
        .select({ ...titleSummary, rating: ratings.value })
        .from(libraryEntries)
        .innerJoin(media, eq(media.id, libraryEntries.mediaId))
        .innerJoin(ratings, ratingOfEntry(ratings))
        .where(theirEntries)
        .orderBy(desc(ratings.value), desc(ratings.updatedAt), media.title)
        .limit(HIGHEST_RATED_SHOWN),
      ctx.db
        .select({ count: count() })
        .from(reviews)
        .innerJoin(media, eq(media.id, reviews.mediaId))
        .where(shownReviews),
      ctx.db.$count(lists, and(eq(lists.userId, userId), visibleList)),
      ctx.db
        .select({ count: count() })
        .from(clubMembers)
        .innerJoin(clubs, eq(clubs.id, clubMembers.clubId))
        .where(and(eq(clubMembers.userId, userId), clubsShown(viewerId, userId, input.asOthers))),
    ]);

    const average = (points: number, rated: number) => (rated > 0 ? points / rated : null);
    const histogram = new Array<number>(HALF_POINTS).fill(0);
    for (const bar of spread) histogram[bar.halfPoint] = bar.count;
    const rated = byType.reduce((sum, row) => sum + row.rated, 0);
    const points = byType.reduce((sum, row) => sum + row.points, 0);
    return {
      /** One entry per medium, in the order the app lists them, even for a medium with nothing. */
      media: mediaTypes.map((type) => {
        const row = byType.find((candidate) => candidate.type === type);
        return {
          type,
          titles: row?.titles ?? 0,
          average: average(row?.points ?? 0, row?.rated ?? 0),
        };
      }),
      ratings: { count: rated, average: average(points, rated), histogram },
      highestRated: withPages(highestRated),
      counts: {
        titles: byType.reduce((sum, row) => sum + row.titles, 0),
        reviews: reviewCount[0]?.count ?? 0,
        lists: listCount,
        clubs: clubCount[0]?.count ?? 0,
      },
    };
  }),

  /**
   * How closely the signed-in person's ratings agree with this person's, as a percentage, over
   * the titles both have rated. This person's rating of a title counts only where their library
   * entry for it is visible to the viewer. Null for a visitor, for one's own profile, and until
   * the two share `MIN_SHARED_RATINGS` rated titles, because fewer say nothing about taste.
   */
  match: protectedProcedure.input(profileOf).query(async ({ ctx, input }) => {
    const userId = await requireProfileOwner(ctx.db, input.username, ctx.session.user.id);
    const viewerId = ctx.session.user.id;
    if (!viewerId || viewerId === userId) return null;

    const theirs = alias(ratings, "theirs");
    const mine = alias(ratings, "mine");
    const shared = await ctx.db
      .select({ ...titleSummary, theirs: theirs.value, mine: mine.value })
      .from(libraryEntries)
      .innerJoin(media, eq(media.id, libraryEntries.mediaId))
      .innerJoin(theirs, ratingOfEntry(theirs))
      .innerJoin(
        mine,
        and(
          eq(mine.userId, viewerId),
          eq(mine.mediaId, libraryEntries.mediaId),
          isNull(mine.episodeId),
        ),
      )
      .where(
        and(
          eq(libraryEntries.userId, userId),
          await visibleFrom(ctx.db, viewerId, userId, libraryEntries.visibility),
        ),
      )
      .orderBy(sql`${theirs.value} + ${mine.value} desc`, media.title);
    if (shared.length < MIN_SHARED_RATINGS) return null;

    const apart =
      shared.reduce((sum, title) => sum + Math.abs(title.theirs - title.mine), 0) / shared.length;
    const bothLoved = shared
      .filter((title) => title.theirs >= LOVED_FROM && title.mine >= LOVED_FROM)
      .slice(0, BOTH_LOVED_SHOWN)
      .map(({ theirs: _theirs, mine: _mine, ...title }) => title);
    return {
      percent: Math.max(0, Math.round(100 - (apart / MAX_RATING) * MATCH_FALLOFF)),
      shared: shared.length,
      /** A few titles both people rated 8.5 or more, the ones they rated highest first. */
      bothLoved: withPages(bothLoved),
    };
  }),

  /**
   * Which of these people the signed-in person follows, and which of them follow back, for
   * drawing follow buttons beside a list of people. Both are empty for a visitor.
   */
  relations: protectedProcedure
    .input(z.object({ usernames: z.array(z.string().max(100)).max(MAX_PEOPLE_ASKED) }))
    .query(async ({ ctx, input }) => {
      const viewerId = ctx.session.user.id;
      const usernames = input.usernames.map((name) => name.toLowerCase());
      if (!viewerId || usernames.length === 0) return { following: [], followedBy: [] };

      const named = inArray(profiles.username, usernames);
      const [following, followedBy] = await Promise.all([
        ctx.db
          .select({ username: profiles.username })
          .from(follows)
          .innerJoin(profiles, eq(profiles.userId, follows.followedId))
          .where(and(eq(follows.followerId, viewerId), named)),
        ctx.db
          .select({ username: profiles.username })
          .from(follows)
          .innerJoin(profiles, eq(profiles.userId, follows.followerId))
          .where(and(eq(follows.followedId, viewerId), named)),
      ]);
      return {
        following: following.map((person) => person.username),
        followedBy: followedBy.map((person) => person.username),
      };
    }),

  /**
   * A person's lists that the viewer may see, most recently changed first, each with the first
   * few of its titles for its artwork: the same shape as the viewer's own lists.
   */
  lists: protectedProcedure.input(profileSeen).query(async ({ ctx, input }) => {
    const userId = await requireProfileOwner(ctx.db, input.username, ctx.session.user.id);
    const found = await ctx.db
      .select({
        id: lists.id,
        name: lists.name,
        description: lists.description,
        visibility: lists.visibility,
        mediaTypes: lists.mediaTypes,
        itemCount,
      })
      .from(lists)
      .where(
        and(
          eq(lists.userId, userId),
          await shownOnProfile(
            ctx.db,
            ctx.session.user.id,
            userId,
            lists.visibility,
            input.asOthers,
          ),
        ),
      )
      .orderBy(desc(lists.updatedAt), lists.name);
    return withArtwork(ctx.db, found);
  }),

  /**
   * The clubs a person is in that the viewer may see, by name, each with what its tile shows
   * and whether the viewer is a member too.
   */
  clubs: protectedProcedure.input(profileSeen).query(async ({ ctx, input }) => {
    const viewerId = ctx.session.user.id;
    const userId = await requireProfileOwner(ctx.db, input.username, viewerId);
    const viewerMembership = alias(clubMembers, "viewer_membership");
    return withTileDetails(
      ctx.db,
      await ctx.db
        .select({ ...clubSummary, isMember: sql<boolean>`${viewerMembership.id} is not null` })
        .from(clubs)
        .innerJoin(clubMembers, eq(clubMembers.clubId, clubs.id))
        .leftJoin(
          viewerMembership,
          and(eq(viewerMembership.clubId, clubs.id), eq(viewerMembership.userId, viewerId)),
        )
        .leftJoin(profiles, eq(profiles.userId, clubs.ownerId))
        .where(and(eq(clubMembers.userId, userId), clubsShown(viewerId, userId, input.asOthers)))
        .orderBy(asc(clubs.name)),
    );
  }),

  /** A person's reviews that the viewer may see, newest first, each with what it is about. */
  reviews: protectedProcedure
    .input(profileSeen.extend({ limit: howMany }))
    .query(async ({ ctx, input }) => {
      const userId = await requireProfileOwner(ctx.db, input.username, ctx.session.user.id);
      const found = await ctx.db
        .select({
          ...titleSummary,
          id: reviews.id,
          body: reviews.body,
          createdAt: reviews.createdAt,
          // The person's rating of the same title or episode, in quarter points.
          rating: ratings.value,
          episodeName: episodes.name,
          episodeNumber: episodes.episodeNumber,
          seasonNumber: seasons.seasonNumber,
        })
        .from(reviews)
        .innerJoin(media, eq(media.id, reviews.mediaId))
        .leftJoin(episodes, eq(episodes.id, reviews.episodeId))
        .leftJoin(seasons, eq(seasons.id, episodes.seasonId))
        .leftJoin(
          ratings,
          and(
            eq(ratings.userId, reviews.userId),
            eq(ratings.mediaId, reviews.mediaId),
            sql`${ratings.episodeId} is not distinct from ${reviews.episodeId}`,
          ),
        )
        .where(await reviewsShown(ctx.db, ctx.session.user.id, userId, input.asOthers))
        .orderBy(desc(reviews.createdAt))
        .limit(input.limit ?? MAX_REVIEWS_SHOWN);
      return found.flatMap(
        ({ providerId, episodeName, episodeNumber, seasonNumber, ...review }) => {
          // `reviewsShown` leaves out titles without one; this tells TypeScript so.
          if (!providerId) return [];
          // Set only for a review of one episode.
          const episode =
            episodeName !== null && episodeNumber !== null && seasonNumber !== null
              ? { name: episodeName, episodeNumber, seasonNumber }
              : null;
          return { ...review, providerId, episode };
        },
      );
    }),

  /**
   * The signed-in person's own name and username. The username is null, and the first name
   * empty, until they have set their profile up; `name` is then whatever they signed in with.
   */
  me: protectedProcedure.query(async ({ ctx }) => {
    const [me] = await ctx.db
      .select({
        name: users.name,
        username: profiles.username,
        firstName: sql<string>`coalesce(${profiles.firstName}, '')`,
        lastName: profiles.lastName,
        /** Who sees what they add unless they say otherwise. Null until they have chosen. */
        defaultVisibility: profiles.defaultVisibility,
        /** Their picture as `Avatar` draws it, and what they chose to get it. */
        picture: shownPicture,
        pictureKind: sql<PictureKind>`coalesce(${profiles.pictureKind}, 'initials')`,
        pictureDrawing: profiles.pictureDrawing,
        pictureMediaId: profiles.pictureMediaId,
      })
      .from(users)
      .leftJoin(profiles, eq(profiles.userId, users.id))
      .where(eq(users.id, ctx.session.user.id));
    if (!me) throw new TRPCError({ code: "NOT_FOUND" });
    /** Whether uploading a picture is offered: only where somewhere is set up to keep it. */
    return { ...me, canUploadPicture: canUploadPictures };
  }),

  /**
   * Titles in the signed-in person's library whose poster could be their picture, the ones they
   * touched most recently first, optionally only those whose name contains `query`.
   */
  posterChoices: protectedProcedure
    .input(z.object({ query: z.string().trim().max(100).optional() }))
    .query(async ({ ctx, input }) => {
      const pattern = input.query ? `%${input.query.replace(/[\\%_]/g, "\\$&")}%` : null;
      return ctx.db
        .select({
          mediaId: media.id,
          type: media.type,
          title: media.title,
          releaseYear: media.releaseYear,
          posterUrl: sql<string>`${media.posterUrl}`,
        })
        .from(libraryEntries)
        .innerJoin(media, eq(media.id, libraryEntries.mediaId))
        .where(
          and(
            eq(libraryEntries.userId, ctx.session.user.id),
            isNotNull(media.posterUrl),
            pattern ? ilike(media.title, pattern) : undefined,
          ),
        )
        .orderBy(desc(libraryEntries.updatedAt), media.title)
        .limit(MAX_POSTERS_OFFERED);
    }),

  /**
   * Chooses the signed-in person's picture: their initials, one of the app's drawings, or the
   * poster of a title in their library. A picture they uploaded before is deleted.
   */
  setPicture: protectedProcedure
    .input(
      z.discriminatedUnion("kind", [
        z.object({ kind: z.literal("initials") }),
        z.object({ kind: z.literal("drawn"), drawing: z.enum(DRAWINGS) }),
        z.object({ kind: z.literal("poster"), mediaId: z.uuid() }),
      ]),
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      if (input.kind === "poster") {
        const [inLibrary] = await ctx.db
          .select({ id: libraryEntries.id })
          .from(libraryEntries)
          .innerJoin(media, eq(media.id, libraryEntries.mediaId))
          .where(
            and(
              eq(libraryEntries.userId, userId),
              eq(libraryEntries.mediaId, input.mediaId),
              isNotNull(media.posterUrl),
            ),
          );
        if (!inLibrary) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Only the poster of a title in your library can be your picture.",
          });
        }
      }
      await setPicture(ctx.db, userId, input);
    }),

  /**
   * Makes a picture the signed-in person sends their picture: a JPEG, PNG, or WebP of at most
   * 2 MB, as base64. The type is read from the picture itself. It is shown at once, and anyone
   * can report it. Answers PRECONDITION_FAILED where uploading is not set up.
   */
  uploadPicture: protectedProcedure
    .input(z.object({ data: z.base64().max(Math.ceil(MAX_PICTURE_BYTES / 3) * 4) }))
    .mutation(async ({ ctx, input }) => {
      if (!canUploadPictures) {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message: "Uploading a picture is not available here.",
        });
      }
      await uploadPicture(ctx.db, ctx.session.user.id, Buffer.from(input.data, "base64"));
    }),

  /**
   * Chooses who sees what the person adds from now on, unless they say otherwise for one
   * thing. What they have already added keeps the visibility it has.
   */
  setDefaultVisibility: protectedProcedure
    .input(z.object({ visibility: z.enum(visibilities) }))
    .mutation(async ({ ctx, input }) => {
      const [saved] = await ctx.db
        .update(profiles)
        .set({ defaultVisibility: input.visibility })
        .where(eq(profiles.userId, ctx.session.user.id))
        .returning({ userId: profiles.userId });
      // Nobody reaches a page that saves anything before the welcome step makes their profile.
      if (!saved) throw new TRPCError({ code: "PRECONDITION_FAILED" });
    }),

  /**
   * Sets the person's name and chooses or changes their username. A first name is required and
   * a last name is not. Answers CONFLICT if the username is taken.
   */
  save: protectedProcedure
    .input(
      z.object({
        username,
        firstName: z.string().trim().min(1).max(40),
        lastName: z.string().trim().max(40).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const lastName = input.lastName || null;
      const name = lastName ? `${input.firstName} ${lastName}` : input.firstName;
      const userId = ctx.session.user.id;
      const [taken] = await ctx.db
        .select({ userId: profiles.userId })
        .from(profiles)
        .where(and(eq(profiles.username, input.username), ne(profiles.userId, userId)));
      if (taken) throw new TRPCError({ code: "CONFLICT", message: "That username is taken." });

      await ctx.db.transaction(async (tx) => {
        await tx
          .insert(profiles)
          .values({ userId, username: input.username, firstName: input.firstName, lastName })
          .onConflictDoUpdate({
            target: profiles.userId,
            set: { username: input.username, firstName: input.firstName, lastName },
          });
        await tx.update(users).set({ name }).where(eq(users.id, userId));
      });
      return { username: input.username, firstName: input.firstName, lastName, name };
    }),

  /** Everything the signed-in person has put into the app, for them to download and keep. */
  export: protectedProcedure.query(({ ctx }) => exportOf(ctx.db, ctx.session.user.id)),

  /**
   * Deletes the signed-in person's account and everything of theirs: library, ratings, reviews,
   * lists, follows, alerts. It cannot be undone. A club they run passes to its longest-standing
   * other member, and goes only when it has none. Picks and discussions they added to other
   * people's clubs stay, credited to nobody.
   */
  deleteAccount: protectedProcedure.mutation(async ({ ctx }) => {
    const { id: userId, email } = ctx.session.user;
    const [profile] = await ctx.db
      .select({ pictureUrl: profiles.pictureUrl })
      .from(profiles)
      .where(eq(profiles.userId, userId));
    await ctx.db.transaction(async (tx) => {
      const owned = await tx.select({ id: clubs.id }).from(clubs).where(eq(clubs.ownerId, userId));
      for (const club of owned) {
        const [heir] = await tx
          .select({ userId: clubMembers.userId })
          .from(clubMembers)
          .where(and(eq(clubMembers.clubId, club.id), ne(clubMembers.userId, userId)))
          .orderBy(asc(clubMembers.createdAt), asc(clubMembers.id))
          .limit(1);
        if (heir) await tx.update(clubs).set({ ownerId: heir.userId }).where(eq(clubs.id, club.id));
      }
      await tx.delete(sentEmails).where(eq(sentEmails.recipient, email.toLowerCase()));
      // Every table of a person's own things goes with this row.
      await tx.delete(users).where(eq(users.id, userId));
    });
    await forgetUpload(profile?.pictureUrl);
  }),
});
