import { TRPCError } from "@trpc/server";
import {
  books,
  creators,
  discoverTitles,
  hiddenRecommendationSeeds,
  hiddenSuggestions,
  libraryEntries,
  media,
  mediaCredits,
  mediaLinks,
  mediaTypes,
  profiles,
  ratings,
} from "@yousiverse/db/schema";
import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import { z } from "zod";
import { genreInput, genreOfSlug, genresAmong, genresOf } from "../genres";
import {
  DISLIKED_BELOW,
  dealByMedium,
  LIKED_FROM,
  onePerAuthor,
  type Scored,
  scoreSimilar,
  topPicks,
} from "../recommendations/score";
import { ensureSimilarAll, readSimilar } from "../recommendations/similar";
import { friendsOf, MAX_GROUP, titlesForUs } from "../recommendations/together";
import { hasPage, titleSummary, withPages } from "../titles";
import { protectedProcedure, router } from "../trpc";
import { notBlocked } from "../visibility";
import { withStatus } from "./catalog";

const MAX_LIKED_TITLES = 12;
const MAX_DISLIKED_TITLES = 2;
const TITLES_PER_ROW = 6;
const MAX_PICKS = 10;

const MAX_ALIKE = 12;
const MAX_LINKED = 12;

const shownTitle = z.object({
  type: z.enum(mediaTypes),
  providerId: z.string().min(1).max(40),
  title: z.string().min(1).max(300),
  releaseYear: z.number().int().nullable(),
  posterUrl: z.url().startsWith("https://").max(500).nullable(),
  backdropUrl: z.url().startsWith("https://").max(500).nullable(),
});

const keyOf = (title: { type: string; providerId: string | null }) =>
  `${title.type}:${title.providerId}`;

const GENERIC_GENRES = new Set(["Drama", "Action", "Adventure", "Comedy"]);
const DISTINCTIVE_GENRES = new Set([
  "Science Fiction",
  "Fantasy",
  "Horror",
  "Mystery",
  "Thriller",
  "Crime",
  "Animation",
  "History",
  "War",
  "Documentary",
  "Romance",
  "Western",
]);
const genreWeight = (genre: string) =>
  DISTINCTIVE_GENRES.has(genre) ? 3 : GENERIC_GENRES.has(genre) ? 1 : 2;

export const recommendationsRouter = router({
  forYou: protectedProcedure
    .input(
      z
        .object({
          types: z.array(z.enum(mediaTypes)).max(mediaTypes.length).default([]),
          genre: genreInput,
        })
        .default({ types: [] }),
    )
    .query(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const felt = withPages(
        await ctx.db
          .select({ ...titleSummary, rating: ratings.value })
          .from(ratings)
          .innerJoin(media, eq(media.id, ratings.mediaId))
          .where(
            and(
              eq(ratings.userId, userId),
              isNull(ratings.episodeId),
              or(gte(ratings.value, LIKED_FROM), lt(ratings.value, DISLIKED_BELOW)),
              isNotNull(media.providerId),
            ),
          )
          .orderBy(desc(ratings.value), desc(ratings.updatedAt), asc(media.id)),
      );
      const liked = dealByMedium(
        felt.filter((title) => title.rating >= LIKED_FROM),
        (title) => title.type,
        MAX_LIKED_TITLES,
      ).sort((a, b) => b.rating - a.rating);
      if (liked.length === 0) {
        return {
          picks: [],
          rows: [],
          linked: [],
          genres: [],
          types: [],
          hasLikedTitles: false,
          incomplete: false,
        };
      }
      const disliked = felt
        .filter((title) => title.rating < DISLIKED_BELOW)
        .slice(-MAX_DISLIKED_TITLES);
      const seeds = [...liked, ...disliked];

      const loved = new Map(
        felt.filter((title) => title.rating >= LIKED_FROM).map((title) => [title.mediaId, title]),
      );
      const lovedIds = [...loved.keys()];
      const [complete, links] = await Promise.all([
        ensureSimilarAll(
          ctx.db,
          seeds.map((seed) => ({ id: seed.mediaId, type: seed.type, providerId: seed.providerId })),
        ),
        lovedIds.length === 0
          ? []
          : ctx.db
              .select({ from: mediaLinks.fromMediaId, to: mediaLinks.toMediaId })
              .from(mediaLinks)
              .where(
                or(
                  inArray(mediaLinks.fromMediaId, lovedIds),
                  inArray(mediaLinks.toMediaId, lovedIds),
                ),
              ),
      ]);

      const seedIds = seeds.map((seed) => seed.mediaId);
      const [listed, known, written, hidden, hiddenSeeds, seedGenres, discoverPool] =
        await Promise.all([
          readSimilar(ctx.db, seedIds),
          ctx.db
            .select({ type: media.type, providerId: media.providerId })
            .from(media)
            .where(
              or(
                inArray(
                  media.id,
                  ctx.db
                    .select({ mediaId: libraryEntries.mediaId })
                    .from(libraryEntries)
                    .where(eq(libraryEntries.userId, userId)),
                ),
                inArray(
                  media.id,
                  ctx.db
                    .select({ mediaId: ratings.mediaId })
                    .from(ratings)
                    .where(eq(ratings.userId, userId)),
                ),
              ),
            ),
          ctx.db
            .select({ mediaId: books.mediaId, authors: books.authors })
            .from(books)
            .where(inArray(books.mediaId, seedIds)),
          ctx.db
            .select({ type: hiddenSuggestions.type, providerId: hiddenSuggestions.providerId })
            .from(hiddenSuggestions)
            .where(eq(hiddenSuggestions.userId, userId)),
          ctx.db
            .select({ mediaId: hiddenRecommendationSeeds.mediaId })
            .from(hiddenRecommendationSeeds)
            .where(eq(hiddenRecommendationSeeds.userId, userId)),
          ctx.db
            .select({ id: media.id, genres: media.genres })
            .from(media)
            .where(inArray(media.id, seedIds)),
          ctx.db
            .selectDistinctOn([discoverTitles.type, discoverTitles.providerId], {
              type: discoverTitles.type,
              providerId: discoverTitles.providerId,
              title: discoverTitles.title,
              releaseYear: discoverTitles.releaseYear,
              posterUrl: discoverTitles.posterUrl,
              backdropUrl: discoverTitles.backdropUrl,
              genres: discoverTitles.genres,
              shelf: discoverTitles.shelf,
              position: discoverTitles.position,
            })
            .from(discoverTitles)
            .where(inArray(discoverTitles.shelf, ["acclaimed", "trending"]))
            .orderBy(discoverTitles.type, discoverTitles.providerId, asc(discoverTitles.position))
            .limit(300),
        ]);

      const hiddenSeedIds = new Set(hiddenSeeds.map((row) => row.mediaId));
      const taken = new Set([...known, ...hidden].map(keyOf));
      const authorOf = new Map(written.map((book) => [book.mediaId, book.authors[0] ?? null]));
      const open = listed.filter((title) => !taken.has(keyOf(title)));
      const genre = genreOfSlug(input.genre);
      const asked = (title: { type: (typeof mediaTypes)[number]; genres: string[] }) =>
        (input.types.length === 0 || input.types.includes(title.type)) &&
        (!genre || genresOf(title.genres).includes(genre));
      const scored = scoreSimilar(
        [...onePerAuthor(liked, authorOf), ...disliked],
        open
          .filter(asked)
          .map(({ seedId, position, genres: _genres, ...title }) => ({ seedId, position, title })),
        (seed) => seed.rating,
        keyOf,
      );
      const ranked = [...scored.values()]
        .filter((entry) => entry.score > 0)
        .sort((a, b) => b.score - a.score || keyOf(a.title).localeCompare(keyOf(b.title)));
      const best = liked.length > 1 ? topPicks(ranked, MAX_PICKS) : [];
      const picked = new Set(best.map((entry) => keyOf(entry.title)));
      const rowOf = new Map<
        string,
        Scored<(typeof ranked)[number]["title"], (typeof seeds)[number]>[]
      >();
      for (const entry of ranked) {
        const strongest = entry.vouches[0]?.seed.mediaId;
        if (picked.has(keyOf(entry.title)) || !strongest) continue;
        rowOf.set(strongest, [...(rowOf.get(strongest) ?? []), entry]);
      }

      const suggested = liked.flatMap((seed) => {
        if (hiddenSeedIds.has(seed.mediaId)) return [];
        const titles = (rowOf.get(seed.mediaId) ?? [])
          .slice(0, TITLES_PER_ROW)
          .map((entry) => entry.title);
        const author = authorOf.get(seed.mediaId) ?? null;
        return titles.length > 0 ? { seed: { ...seed, author }, titles } : [];
      });

      const providerIds = [
        ...best.map((entry) => entry.title.providerId),
        ...suggested.flatMap((row) => row.titles.map((title) => title.providerId)),
      ];
      const rated =
        providerIds.length === 0
          ? []
          : await ctx.db
              .select({
                type: media.type,
                providerId: media.providerId,
                average: sql<number>`avg(${ratings.value})::float`,
              })
              .from(ratings)
              .innerJoin(media, eq(media.id, ratings.mediaId))
              .where(and(isNull(ratings.episodeId), inArray(media.providerId, providerIds)))
              .groupBy(media.type, media.providerId);
      const averageOf = new Map(rated.map((title) => [keyOf(title), title.average]));
      const withAverage = <Title extends { type: string; providerId: string }>(title: Title) => ({
        ...title,
        average: averageOf.get(keyOf(title)) ?? null,
      });

      const picks = best.map((entry) => ({
        ...withAverage(entry.title),
        because: entry.vouches.map(({ seed }) => seed.title),
      }));
      const rows = suggested.map(({ seed, titles }) => ({ seed, titles: titles.map(withAverage) }));

      const reasonOf = new Map<string, (typeof felt)[number]>();
      for (const { from, to } of links) {
        const [seed, other] = loved.has(from) ? [loved.get(from), to] : [loved.get(to), from];
        if (seed && !loved.has(other) && !reasonOf.has(other)) reasonOf.set(other, seed);
      }
      const across =
        reasonOf.size === 0
          ? []
          : withPages(
              await ctx.db
                .select({ ...titleSummary, genres: media.genres })
                .from(media)
                .where(and(inArray(media.id, [...reasonOf.keys()]), hasPage))
                .orderBy(asc(media.title)),
            );
      const universeLinked = across
        .flatMap(({ genres, ...title }) => {
          const seed = reasonOf.get(title.mediaId);
          const wanted = seed && seed.type !== title.type && !taken.has(keyOf(title));
          return wanted && asked({ type: title.type, genres })
            ? {
                ...title,
                because: seed.title,
                becauseType: seed.type,
                creatorName: null as string | null,
                matchKind: "universe" as const,
                sharedGenres: [] as string[],
                seedRating: seed.rating,
              }
            : [];
        })
        .sort((a, b) => b.seedRating - a.seedRating || a.title.localeCompare(b.title))
        .slice(0, MAX_LINKED)
        .map(({ seedRating: _rating, ...item }) => item);

      const usedLinkedKeys = new Set(universeLinked.map(keyOf));
      type CrossRec = {
        type: (typeof mediaTypes)[number];
        providerId: string;
        title: string;
        releaseYear: number | null;
        posterUrl: string | null;
        backdropUrl: string | null;
        because: string;
        becauseType: (typeof mediaTypes)[number];
        creatorName: string | null;
        matchKind: "creator" | "taste";
        sharedGenres: string[];
      };

      const creatorRows =
        lovedIds.length === 0
          ? []
          : await ctx.db
              .select({
                seedMediaId: mediaCredits.mediaId,
                creatorId: mediaCredits.creatorId,
                creatorName: creators.name,
              })
              .from(mediaCredits)
              .innerJoin(creators, eq(creators.id, mediaCredits.creatorId))
              .where(inArray(mediaCredits.mediaId, lovedIds));

      const creatorLinked: CrossRec[] = [];
      if (creatorRows.length > 0 && universeLinked.length < MAX_LINKED) {
        const seedByCreator = new Map<
          string,
          { seed: (typeof felt)[number]; creatorName: string }
        >();
        for (const row of creatorRows) {
          const seed = loved.get(row.seedMediaId);
          if (!seed || hiddenSeedIds.has(seed.mediaId)) continue;
          const prev = seedByCreator.get(row.creatorId);
          if (!prev || seed.rating > prev.seed.rating) {
            seedByCreator.set(row.creatorId, { seed, creatorName: row.creatorName });
          }
        }
        const creatorIds = [...seedByCreator.keys()];
        if (creatorIds.length > 0) {
          const otherWorks = withPages(
            await ctx.db
              .select({
                creatorId: mediaCredits.creatorId,
                ...titleSummary,
                genres: media.genres,
              })
              .from(mediaCredits)
              .innerJoin(media, eq(media.id, mediaCredits.mediaId))
              .where(and(inArray(mediaCredits.creatorId, creatorIds), hasPage))
              .orderBy(desc(media.releaseYear), asc(media.title))
              .limit(60),
          );
          for (const work of otherWorks) {
            const match = seedByCreator.get(work.creatorId);
            if (!match) continue;
            const { seed, creatorName } = match;
            const key = keyOf(work);
            if (seed.type === work.type || taken.has(key) || usedLinkedKeys.has(key)) continue;
            if (!asked({ type: work.type, genres: work.genres })) continue;
            usedLinkedKeys.add(key);
            creatorLinked.push({
              type: work.type,
              providerId: work.providerId,
              title: work.title,
              releaseYear: work.releaseYear,
              posterUrl: work.posterUrl,
              backdropUrl: work.backdropUrl,
              because: seed.title,
              becauseType: seed.type,
              creatorName,
              matchKind: "creator",
              sharedGenres: [],
            });
            if (universeLinked.length + creatorLinked.length >= MAX_LINKED) break;
          }
        }
      }

      const genresBySeed = new Map(seedGenres.map((row) => [row.id, genresOf(row.genres)]));
      const tasteCandidates: (CrossRec & { score: number })[] = [];

      for (const candidate of discoverPool) {
        const key = keyOf(candidate);
        if (taken.has(key) || usedLinkedKeys.has(key)) continue;
        if (!asked({ type: candidate.type, genres: candidate.genres })) continue;
        const candGenres = new Set(genresOf(candidate.genres));
        if (candGenres.size === 0) continue;
        let bestSeed: (typeof liked)[number] | null = null;
        let bestShared: string[] = [];
        let bestWeight = 0;
        for (const seed of liked) {
          if (seed.type === candidate.type || hiddenSeedIds.has(seed.mediaId)) continue;
          const sg = genresBySeed.get(seed.mediaId) ?? [];
          const shared = sg.filter((g) => candGenres.has(g));
          const weight = shared.reduce((sum, g) => sum + genreWeight(g), 0);
          if (weight > bestWeight || (weight === bestWeight && shared.length > bestShared.length)) {
            bestWeight = weight;
            bestShared = shared.sort((a, b) => genreWeight(b) - genreWeight(a));
            bestSeed = seed;
          }
        }
        if (bestSeed && bestWeight >= 4) {
          tasteCandidates.push({
            type: candidate.type,
            providerId: candidate.providerId,
            title: candidate.title,
            releaseYear: candidate.releaseYear,
            posterUrl: candidate.posterUrl,
            backdropUrl: candidate.backdropUrl,
            because: bestSeed.title,
            becauseType: bestSeed.type,
            creatorName: null,
            matchKind: "taste",
            sharedGenres: bestShared.slice(0, 2),
            score: bestWeight * 10 + bestSeed.rating + (candidate.shelf === "acclaimed" ? 5 : 0),
          });
        }
      }

      tasteCandidates.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
      const byTargetType = new Map<string, typeof tasteCandidates>();
      for (const item of tasteCandidates) {
        const bucket = byTargetType.get(item.type) ?? [];
        bucket.push(item);
        byTargetType.set(item.type, bucket);
      }
      const tasteLinked: CrossRec[] = [];
      const need = Math.max(0, MAX_LINKED - universeLinked.length - creatorLinked.length);
      let round = 0;
      while (tasteLinked.length < need) {
        let added = false;
        for (const medium of mediaTypes) {
          const item = byTargetType.get(medium)?.[round];
          if (!item) continue;
          const { score: _score, ...clean } = item;
          tasteLinked.push(clean);
          added = true;
          if (tasteLinked.length >= need) break;
        }
        if (!added) break;
        round++;
      }

      const linked = [...universeLinked, ...creatorLinked, ...tasteLinked];

      return {
        picks,
        rows,
        linked,
        genres: genresAmong(open),
        types: mediaTypes.filter((type) => open.some((title) => title.type === type)),
        hasLikedTitles: true,
        incomplete: !complete,
      };
    }),

  like: protectedProcedure.input(z.object({ mediaId: z.uuid() })).query(async ({ ctx, input }) => {
    const [title] = withPages(
      await ctx.db
        .select({ id: media.id, type: media.type, providerId: media.providerId })
        .from(media)
        .where(eq(media.id, input.mediaId)),
    );
    if (!title) throw new TRPCError({ code: "NOT_FOUND", message: "No such title." });
    const complete = await ensureSimilarAll(ctx.db, [title]);
    const alike = (await readSimilar(ctx.db, [title.id]))
      .slice(0, MAX_ALIKE)
      .map(({ seedId: _seed, position: _position, genres: _genres, ...other }) => other);
    return { titles: await withStatus(ctx, alike), incomplete: !complete };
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

  forUs: protectedProcedure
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
            message: "For us is for friends only.",
          });
        }
        return otherId;
      });
      return titlesForUs(ctx.db, viewerId, otherIds, {
        types: input.types,
        withMe: input.withMe,
        genre: genreOfSlug(input.genre),
        seen: input.seen,
      });
    }),
});
