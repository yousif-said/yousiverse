import { TRPCError } from "@trpc/server";
import {
  hiddenRecommendationSeeds,
  hiddenSuggestions,
  media,
  mediaTypes,
  profiles,
} from "@yousiverse/db/schema";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { genreInput, genreOfSlug } from "../genres";
import { findCrossPicks } from "../recommendations/cross";
import {
  hiddenBy,
  keyOf,
  suggestionsFor,
  TITLES_PER_ROW,
  takenBy,
  withAverages,
} from "../recommendations/for-you";
import { ensureSimilarAll, readSimilar } from "../recommendations/similar";
import { friendsOf, MAX_GROUP, titlesForUs } from "../recommendations/together";
import { titleSummary, withPages } from "../titles";
import { askingProcedure, protectedProcedure, router } from "../trpc";
import { notBlocked } from "../visibility";
import { ERA_SLUGS } from "../words";
import { withStatus } from "./catalog";

const MAX_LINKED = 12;
const MAX_TITLE_CROSS = 24;
const PAGE_SIZE = 24;
const MAX_PAGE = 20;

const narrowing = {
  types: z.array(z.enum(mediaTypes)).max(mediaTypes.length).default([]),
  genre: genreInput,
  era: z.enum(ERA_SLUGS).optional(),
};

const shownTitle = z.object({
  type: z.enum(mediaTypes),
  providerId: z.string().min(1).max(40),
  title: z.string().min(1).max(300),
  releaseYear: z.number().int().nullable(),
  posterUrl: z.url().startsWith("https://").max(500).nullable(),
  backdropUrl: z.url().startsWith("https://").max(500).nullable(),
});

const pageOf = <Item>(items: Item[], page: number) => ({
  titles: items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
  more: items.length > page * PAGE_SIZE,
});

export const recommendationsRouter = router({
  forYou: protectedProcedure
    .input(z.object(narrowing).default({ types: [] }))
    .query(async ({ ctx, input }) => {
      const found = await suggestionsFor(ctx.db, ctx.session.user.id, {
        types: input.types,
        genre: genreOfSlug(input.genre),
        era: input.era,
      });
      if (!found) {
        return {
          picks: [],
          morePicks: false,
          rows: [],
          linked: [],
          moreLinked: false,
          genres: [],
          types: [],
          hasLikedTitles: false,
          incomplete: false,
        };
      }
      const best = found.picks.slice(0, found.topPicks);
      const rows = found.rows.map(({ seed, titles }) => ({
        seed,
        titles: titles.slice(0, TITLES_PER_ROW),
        more: titles.length > TITLES_PER_ROW,
      }));
      const [rated, linked] = await Promise.all([
        withAverages(ctx.db, [...best, ...rows.flatMap((row) => row.titles)]),
        found.across(MAX_LINKED + 1),
      ]);
      const averageOf = new Map(rated.map((title) => [keyOf(title), title.average]));
      const withAverage = <Title extends { type: string; providerId: string }>(title: Title) => ({
        ...title,
        average: averageOf.get(keyOf(title)) ?? null,
      });
      return {
        picks: best.map(withAverage),
        morePicks: found.picks.length > best.length,
        rows: rows.map((row) => ({ ...row, titles: row.titles.map(withAverage) })),
        linked: linked.slice(0, MAX_LINKED),
        moreLinked: linked.length > MAX_LINKED,
        genres: found.genres,
        types: found.types,
        hasLikedTitles: true,
        incomplete: !found.complete,
      };
    }),

  /** One part of For you in full, a page at a time: the picks, Across media, or a title's row. */
  forYouAll: protectedProcedure
    .input(
      z.object({
        ...narrowing,
        of: z.union([z.enum(["picks", "across"]), z.uuid()]),
        page: z.number().int().min(1).max(MAX_PAGE).default(1),
      }),
    )
    .query(async ({ ctx, input: { of, page, types, genre, era } }) => {
      const found = await suggestionsFor(ctx.db, ctx.session.user.id, {
        types,
        genre: genreOfSlug(genre),
        era,
      });
      const nothing = { picks: [], linked: [], seed: null, more: false, incomplete: false };
      if (!found) return nothing;
      const incomplete = !found.complete;
      if (of === "across") {
        const { titles, more } = pageOf(await found.across(page * PAGE_SIZE + 1), page);
        return { ...nothing, linked: titles, more, incomplete };
      }
      const row = of === "picks" ? undefined : found.rows.find(({ seed }) => seed.mediaId === of);
      const { titles, more } = pageOf(
        of === "picks"
          ? found.picks
          : (row?.titles ?? []).map((title) => ({ ...title, because: [] })),
        page,
      );
      return {
        ...nothing,
        picks: await withAverages(ctx.db, titles),
        seed: row?.seed ?? null,
        more,
        incomplete,
      };
    }),

  like: protectedProcedure.input(z.object({ mediaId: z.uuid() })).query(async ({ ctx, input }) => {
    const [title] = withPages(
      await ctx.db
        .select({ ...titleSummary })
        .from(media)
        .where(eq(media.id, input.mediaId)),
    );
    if (!title) throw new TRPCError({ code: "NOT_FOUND", message: "Title not found" });
    const userId = ctx.session.user.id;
    const [hidden, begun] = await Promise.all([
      hiddenBy(ctx.db, userId),
      takenBy(ctx.db, userId, { exceptWanted: true }),
    ]);
    const [complete, crossFound] = await Promise.all([
      ensureSimilarAll(ctx.db, [
        { id: title.mediaId, type: title.type, providerId: title.providerId },
      ]),
      findCrossPicks(ctx.db, [title], {
        limit: MAX_TITLE_CROSS,
        exclude: new Set([...hidden, keyOf(title)]),
        excludeAlike: begun,
      }),
    ]);
    const alike = (await readSimilar(ctx.db, [title.mediaId]))
      .filter((other) => !hidden.has(keyOf(other)))
      .map(({ seedId: _seed, position: _position, genres: _genres, ...other }) => other);
    const [titles, cross] = await Promise.all([
      withStatus(ctx, alike),
      withStatus(ctx, crossFound),
    ]);
    return { titles, cross, incomplete: !complete };
  }),

  hide: protectedProcedure.input(shownTitle).mutation(async ({ ctx, input }) => {
    await ctx.db
      .insert(hiddenSuggestions)
      .values({ ...input, userId: ctx.session.user.id })
      .onConflictDoNothing();
  }),

  restore: protectedProcedure
    .input(shownTitle.pick({ type: true, providerId: true }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db
        .delete(hiddenSuggestions)
        .where(
          and(
            eq(hiddenSuggestions.userId, ctx.session.user.id),
            eq(hiddenSuggestions.type, input.type),
            eq(hiddenSuggestions.providerId, input.providerId),
          ),
        );
    }),

  hidden: protectedProcedure.query(({ ctx }) =>
    ctx.db
      .select({
        type: hiddenSuggestions.type,
        providerId: hiddenSuggestions.providerId,
        title: hiddenSuggestions.title,
        releaseYear: hiddenSuggestions.releaseYear,
        posterUrl: hiddenSuggestions.posterUrl,
        backdropUrl: hiddenSuggestions.backdropUrl,
      })
      .from(hiddenSuggestions)
      .where(eq(hiddenSuggestions.userId, ctx.session.user.id))
      .orderBy(desc(hiddenSuggestions.hiddenAt), asc(hiddenSuggestions.id)),
  ),

  hideSeed: protectedProcedure
    .input(z.object({ mediaId: z.uuid() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db
        .insert(hiddenRecommendationSeeds)
        .values({ userId: ctx.session.user.id, mediaId: input.mediaId })
        .onConflictDoNothing();
    }),

  restoreSeed: protectedProcedure
    .input(z.object({ mediaId: z.uuid() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db
        .delete(hiddenRecommendationSeeds)
        .where(
          and(
            eq(hiddenRecommendationSeeds.userId, ctx.session.user.id),
            eq(hiddenRecommendationSeeds.mediaId, input.mediaId),
          ),
        );
    }),

  hiddenSeeds: protectedProcedure.query(async ({ ctx }) =>
    withPages(
      await ctx.db
        .select({
          ...titleSummary,
          hiddenAt: hiddenRecommendationSeeds.hiddenAt,
        })
        .from(hiddenRecommendationSeeds)
        .innerJoin(media, eq(media.id, hiddenRecommendationSeeds.mediaId))
        .where(eq(hiddenRecommendationSeeds.userId, ctx.session.user.id))
        .orderBy(desc(hiddenRecommendationSeeds.hiddenAt)),
    ),
  ),

  friends: protectedProcedure.query(async ({ ctx }) =>
    (await friendsOf(ctx.db, ctx.session.user.id)).map(({ username, name, picture }) => ({
      username,
      name,
      picture,
    })),
  ),

  forUs: askingProcedure
    .input(
      z.object({
        usernames: z
          .array(z.string().max(100))
          .min(1)
          .max(MAX_GROUP - 1),
        types: z.array(z.enum(mediaTypes)).max(mediaTypes.length).default([]),
        withMe: z.boolean().default(true),
        genre: genreInput,
        seen: z.boolean().default(false),
        era: z.enum(ERA_SLUGS).optional(),
        all: z.enum(["suggested", "wanted"]).optional(),
        page: z.number().int().min(1).max(MAX_PAGE).default(1),
      }),
    )
    .query(async ({ ctx, input }) => {
      const viewerId = ctx.session.user.id;
      const names = [...new Set(input.usernames.map((name) => name.toLowerCase()))];
      const [matched, friends] = await Promise.all([
        ctx.db
          .select({ userId: profiles.userId, username: profiles.username })
          .from(profiles)
          .where(and(inArray(profiles.username, names), notBlocked(viewerId, profiles.userId))),
        friendsOf(ctx.db, viewerId),
      ]);
      const friendIds = new Set(friends.map((friend) => friend.userId));
      const idByName = new Map(matched.map((p) => [p.username, p.userId]));
      const otherIds = names.map((name) => {
        const otherId = idByName.get(name);
        if (!otherId) throw new TRPCError({ code: "NOT_FOUND" });
        if (!friendIds.has(otherId)) {
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "For us is only available for friends",
          });
        }
        return otherId;
      });
      return titlesForUs(ctx.db, viewerId, otherIds, {
        types: input.types,
        withMe: input.withMe,
        genre: genreOfSlug(input.genre),
        seen: input.seen,
        era: input.era,
        all: input.all,
        page: input.page,
      });
    }),
});
