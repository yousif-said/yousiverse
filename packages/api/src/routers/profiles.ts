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
import { eachWord, genreInput, genreOfSlug, genresOf, holdsGenre } from "../genres";
import { listedName, shownName, shownPicture } from "../people";
import {
  canUploadPictures,
  forgetUpload,
  MAX_PICTURE_BYTES,
  setPicture,
  uploadPicture,
} from "../pictures";
import { reactionsTo } from "../reactions";
import { spoilerKeptFrom } from "../spoilers";
import { hasPage, releasedIn, titleSummary, withPages } from "../titles";
import { accountProcedure, protectedProcedure, router } from "../trpc";
import { areFriends, notBlocked } from "../visibility";
import { ERA_SLUGS } from "../words";
import { summaryFields as clubSummary, withTileDetails } from "./clubs";
import { itemCount, withArtwork } from "./lists";

const MAX_REVIEWS_SHOWN = 50;
const MAX_ENTRIES_SHOWN = 3000;
const MAX_PEOPLE_FOUND = 12;
const MAX_PEOPLE_ASKED = 200;
const MAX_POSTERS_OFFERED = 48;
const HIGHEST_RATED_SHOWN = 10;
const MAX_SECTIONS_FOLDED = 100;
const HALF_POINTS = MAX_RATING / 2 + 1;

async function profileVisibility(
  db: Database,
  viewerId: string,
  ownerId: string,
  asOthers?: boolean,
): Promise<(visibility: AnyPgColumn) => SQL> {
  if (viewerId === ownerId) {
    return (visibility) => (asOthers ? eq(visibility, "public") : sql`true`);
  }
  const friends = await areFriends(db, viewerId, ownerId);
  return (visibility) =>
    friends ? inArray(visibility, ["public", "friends"]) : eq(visibility, "public");
}

async function shownOnProfile(
  db: Database,
  viewerId: string,
  ownerId: string,
  visibility: AnyPgColumn,
  asOthers?: boolean,
): Promise<SQL> {
  const filter = await profileVisibility(db, viewerId, ownerId, asOthers);
  return filter(visibility);
}

async function reviewsShown(db: Database, viewerId: string, userId: string, asOthers?: boolean) {
  return and(
    eq(reviews.userId, userId),
    await shownOnProfile(db, viewerId, userId, reviews.visibility, asOthers),
    isNotNull(media.providerId),
  );
}

const username = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_]{3,20}$/);

function clubsShown(viewerId: string, ownerId: string, asOthers?: boolean): SQL {
  const isPublic = eq(clubs.access, "public");
  if (viewerId === ownerId) return asOthers ? isPublic : sql`true`;
  const viewerIsMember = sql`exists (select 1 from "club_members" as "viewer_clubs" where "viewer_clubs"."club_id" = "clubs"."id" and "viewer_clubs"."user_id" = ${viewerId})`;
  return or(isPublic, viewerIsMember) as SQL;
}

export async function requireProfileOwner(
  db: Database,
  name: string,
  viewerId: string | undefined,
): Promise<string> {
  const [profile] = await db
    .select({ userId: profiles.userId })
    .from(profiles)
    .where(and(eq(profiles.username, name.toLowerCase()), notBlocked(viewerId, profiles.userId)));
  if (!profile) throw new TRPCError({ code: "NOT_FOUND" });
  return profile.userId;
}

export const profileOf = z.object({ username: z.string().max(100) });
const profileSeen = profileOf.extend({ asOthers: z.boolean().optional() });
export const howMany = z.number().int().min(1).max(3001).optional();

type RatingColumns = Record<"userId" | "mediaId" | "episodeId", AnyPgColumn>;

const ratingOfEntry = (rated: RatingColumns) =>
  and(
    eq(rated.userId, libraryEntries.userId),
    eq(rated.mediaId, libraryEntries.mediaId),
    isNull(rated.episodeId),
  );

export const profilesRouter = router({
  get: protectedProcedure.input(profileOf).query(async ({ ctx, input }) => {
    const userId = await requireProfileOwner(ctx.db, input.username, ctx.session.user.id);
    const [found] = await ctx.db
      .select({
        username: profiles.username,
        name: listedName,
        joinedAt: users.createdAt,
        picture: shownPicture,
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
      pictureFrom:
        posterType && posterProviderId && posterTitle
          ? { type: posterType, providerId: posterProviderId, title: posterTitle }
          : null,
      isOwner,
      followerCount: followers?.count ?? 0,
      followingCount: following?.count ?? 0,
      isFollowing: Boolean(viewerFollows),
      followsYou: Boolean(followsViewer),
    };
  }),

  search: protectedProcedure
    .input(z.object({ query: z.string().trim().min(1).max(50) }))
    .query(({ ctx, input }) => {
      const pattern = containing(input.query);
      return ctx.db
        .select({ username: profiles.username, name: listedName, picture: shownPicture })
        .from(profiles)
        .where(
          and(
            or(ilike(profiles.username, pattern), ilike(listedName, pattern)),
            notBlocked(ctx.session.user.id, profiles.userId),
          ),
        )
        .orderBy(profiles.username)
        .limit(MAX_PEOPLE_FOUND);
    }),

  library: protectedProcedure
    .input(
      profileSeen.extend({
        type: z.enum(mediaTypes).optional(),
        status: z.enum(libraryStatuses).optional(),
        genre: genreInput,
        era: z.enum(ERA_SLUGS).optional(),
        sort: z.enum(["recent", "rating", "lowest", "title"]).default("recent"),
        limit: howMany,
      }),
    )
    .query(async ({ ctx, input }) => {
      const userId = await requireProfileOwner(ctx.db, input.username, ctx.session.user.id);
      const genre = genreOfSlug(input.genre);
      const order =
        input.sort === "recent"
          ? [desc(libraryEntries.updatedAt), media.title]
          : input.sort === "title"
            ? [asc(media.title), desc(libraryEntries.updatedAt)]
            : [
                sql`${ratings.value} ${sql.raw(input.sort === "lowest" ? "asc" : "desc")} nulls last`,
                desc(libraryEntries.updatedAt),
                media.title,
              ];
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
            genre && holdsGenre(media.genres, genre),
            releasedIn(input.era),
          ),
        )
        .orderBy(...order)
        .limit(input.limit ?? MAX_ENTRIES_SHOWN);
      return withPages(entries);
    }),

  genres: protectedProcedure
    .input(profileSeen.extend({ type: z.enum(mediaTypes).optional() }))
    .query(async ({ ctx, input }) => {
      const viewerId = ctx.session.user.id;
      const userId = await requireProfileOwner(ctx.db, input.username, viewerId);
      const words = await ctx.db
        .selectDistinct({ word: eachWord(media.genres) })
        .from(libraryEntries)
        .innerJoin(media, eq(media.id, libraryEntries.mediaId))
        .where(
          and(
            eq(libraryEntries.userId, userId),
            await shownOnProfile(
              ctx.db,
              viewerId,
              userId,
              libraryEntries.visibility,
              input.asOthers,
            ),
            hasPage,
            input.type && eq(media.type, input.type),
          ),
        );
      return genresOf(words.map(({ word }) => word));
    }),

  stats: protectedProcedure.input(profileSeen).query(async ({ ctx, input }) => {
    const userId = await requireProfileOwner(ctx.db, input.username, ctx.session.user.id);
    const viewerId = ctx.session.user.id;
    const allowed = await profileVisibility(ctx.db, viewerId, userId, input.asOthers);
    const visibleEntry = allowed(libraryEntries.visibility);
    const shownReviews = and(
      eq(reviews.userId, userId),
      allowed(reviews.visibility),
      isNotNull(media.providerId),
    );
    const visibleList = allowed(lists.visibility);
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

  reviews: protectedProcedure
    .input(profileSeen.extend({ limit: howMany }))
    .query(async ({ ctx, input }) => {
      const userId = await requireProfileOwner(ctx.db, input.username, ctx.session.user.id);
      const found = await ctx.db
        .select({
          ...titleSummary,
          id: reviews.id,
          body: reviews.body,
          spoiler: reviews.spoiler,
          kept: spoilerKeptFrom(ctx.session.user.id),
          ...reactionsTo("reviewId", reviews.id, ctx.session.user.id),
          createdAt: reviews.createdAt,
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
          if (!providerId) return [];
          const episode =
            episodeName !== null && episodeNumber !== null && seasonNumber !== null
              ? { name: episodeName, episodeNumber, seasonNumber }
              : null;
          return { ...review, providerId, episode, mine: userId === ctx.session.user.id };
        },
      );
    }),

  me: protectedProcedure.query(async ({ ctx }) => {
    const [me] = await ctx.db
      .select({
        // Before the welcome step there is only the name the account came with.
        name: sql<string>`coalesce(${shownName}, ${users.name})`,
        username: profiles.username,
        firstName: sql<string>`coalesce(${profiles.firstName}, '')`,
        lastName: profiles.lastName,
        defaultVisibility: profiles.defaultVisibility,
        picture: shownPicture,
        pictureKind: sql<PictureKind>`coalesce(${profiles.pictureKind}, 'initials')`,
        pictureDrawing: profiles.pictureDrawing,
        pictureMediaId: profiles.pictureMediaId,
      })
      .from(users)
      .leftJoin(profiles, eq(profiles.userId, users.id))
      .where(eq(users.id, ctx.session.user.id));
    if (!me) throw new TRPCError({ code: "NOT_FOUND" });
    return { ...me, canUploadPicture: canUploadPictures };
  }),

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
            message: "Choose artwork from a title in your library",
          });
        }
      }
      await setPicture(ctx.db, userId, input);
    }),

  uploadPicture: protectedProcedure
    .input(z.object({ data: z.base64().max(Math.ceil(MAX_PICTURE_BYTES / 3) * 4) }))
    .mutation(async ({ ctx, input }) => {
      if (!canUploadPictures) {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message: "Picture uploads aren't enabled",
        });
      }
      await uploadPicture(ctx.db, ctx.session.user.id, Buffer.from(input.data, "base64"));
    }),

  fold: protectedProcedure
    .input(z.object({ section: z.string().trim().min(1).max(100), folded: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      const others = sql`array_remove(${profiles.collapsed}, ${input.section})`;
      // Only the latest are kept, so rows that no longer exist fall off the front.
      const added = sql`(array_append(${others}, ${input.section}))[greatest(1, cardinality(${others}) + 2 - ${MAX_SECTIONS_FOLDED}):]`;
      await ctx.db
        .update(profiles)
        .set({ collapsed: input.folded ? added : others })
        .where(eq(profiles.userId, ctx.session.user.id));
    }),

  setDefaultVisibility: protectedProcedure
    .input(z.object({ visibility: z.enum(visibilities) }))
    .mutation(async ({ ctx, input }) => {
      const [saved] = await ctx.db
        .update(profiles)
        .set({ defaultVisibility: input.visibility })
        .where(eq(profiles.userId, ctx.session.user.id))
        .returning({ userId: profiles.userId });
      if (!saved) throw new TRPCError({ code: "PRECONDITION_FAILED" });
    }),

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
      if (taken) throw new TRPCError({ code: "CONFLICT", message: "That username is taken" });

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

  export: accountProcedure.query(({ ctx }) => exportOf(ctx.db, ctx.session.user.id)),

  deleteAccount: accountProcedure.mutation(async ({ ctx }) => {
    const { id: userId, email } = ctx.session.user;
    const [profile] = await ctx.db
      .select({ pictureUrl: profiles.pictureUrl })
      .from(profiles)
      .where(eq(profiles.userId, userId));
    const uploads = [profile?.pictureUrl];
    await ctx.db.transaction(async (tx) => {
      const owned = await tx
        .select({ id: clubs.id, pictureUrl: clubs.pictureUrl })
        .from(clubs)
        .where(eq(clubs.ownerId, userId));
      for (const club of owned) {
        const [heir] = await tx
          .select({ userId: clubMembers.userId })
          .from(clubMembers)
          .where(and(eq(clubMembers.clubId, club.id), ne(clubMembers.userId, userId)))
          .orderBy(asc(clubMembers.createdAt), asc(clubMembers.id))
          .limit(1);
        if (heir) await tx.update(clubs).set({ ownerId: heir.userId }).where(eq(clubs.id, club.id));
        else uploads.push(club.pictureUrl);
      }
      await tx
        .delete(sentEmails)
        .where(inArray(sentEmails.recipient, [email.toLowerCase(), userId]));
      await tx.delete(users).where(eq(users.id, userId));
    });
    await Promise.all(uploads.map(forgetUpload));
  }),
});
