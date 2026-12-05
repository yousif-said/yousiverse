import { TRPCError } from "@trpc/server";
import { books, libraryEntries, media, mediaTypes, ratings } from "@yousiverse/db/schema";
import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import { z } from "zod";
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
import { titleSummary, withPages } from "../titles";
import { protectedProcedure, router } from "../trpc";
import { areFriends } from "../visibility";
import { requireProfileOwner } from "./profiles";

/** How many liked titles suggestions are drawn from. Each can cost a provider request. */
const MAX_LIKED_TITLES = 12;
/** How many of the lowest-rated titles count against what is like them. */
const MAX_DISLIKED_TITLES = 2;
const TITLES_PER_ROW = 6;
/** How many of the best suggestions lead the page, whatever their medium. */
const MAX_PICKS = 10;

const keyOf = (title: { type: string; providerId: string | null }) =>
  `${title.type}:${title.providerId}`;

export const recommendationsRouter = router({
  /**
   * Titles like the ones the signed-in person rated highest, drawn evenly from every medium
   * they like. Every liked title vouches for what its provider calls similar, more for a higher
   * rating and a place nearer the top of the provider's list, and the titles they rated lowest
   * count against what is like them (`score.ts`). The best of every medium come first, as picks;
   * every other title goes in the row of the liked title that vouches for it most, best first.
   * Leaves out everything already in their library or rated by them, and shows
   * each suggestion once. A suggestion that is in the catalog and has been rated carries
   * everyone's average.
   */
  forYou: protectedProcedure.query(async ({ ctx }) => {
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
      return { picks: [], rows: [], hasLikedTitles: false, incomplete: false };
    }
    const disliked = felt
      .filter((title) => title.rating < DISLIKED_BELOW)
      .slice(-MAX_DISLIKED_TITLES);
    const seeds = [...liked, ...disliked];

    const complete = await ensureSimilarAll(
      ctx.db,
      seeds.map((seed) => ({ id: seed.mediaId, type: seed.type, providerId: seed.providerId })),
    );

    const seedIds = seeds.map((seed) => seed.mediaId);
    const [listed, known, written] = await Promise.all([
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
      // A book's row is its author's other books, so the row is headed with the author's name.
      // Read after the similar titles, which is when a book's details are sure to be stored.
      ctx.db
        .select({ mediaId: books.mediaId, authors: books.authors })
        .from(books)
        .where(inArray(books.mediaId, seedIds)),
    ]);

    const taken = new Set(known.map(keyOf));
    const authorOf = new Map(written.map((book) => [book.mediaId, book.authors[0] ?? null]));
    const scored = scoreSimilar(
      [...onePerAuthor(liked, authorOf), ...disliked],
      listed
        .filter((title) => !taken.has(keyOf(title)))
        .map(({ seedId, position, ...title }) => ({ seedId, position, title })),
      (seed) => seed.rating,
      keyOf,
    );
    const ranked = [...scored.values()]
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score || keyOf(a.title).localeCompare(keyOf(b.title)));
    // With one favorite there is nothing to combine: its own row says it all.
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
    /** Everyone's average in quarter points, or null when nobody here has rated it. */
    const withAverage = <Title extends { type: string; providerId: string }>(title: Title) => ({
      ...title,
      average: averageOf.get(keyOf(title)) ?? null,
    });

    const picks = best.map((entry) => ({
      ...withAverage(entry.title),
      /** The liked titles it is like, the strongest first. */
      because: entry.vouches.map(({ seed }) => seed.title),
    }));
    const rows = suggested.map(({ seed, titles }) => ({ seed, titles: titles.map(withAverage) }));
    return { picks, rows, hasLikedTitles: true, incomplete: !complete };
  }),

  /** The signed-in person's friends: the people "For us" can be for. */
  friends: protectedProcedure.query(async ({ ctx }) =>
    (await friendsOf(ctx.db, ctx.session.user.id)).map(({ username, name, picture }) => ({
      username,
      name,
      picture,
    })),
  ),

  /**
   * "For us": what the signed-in person and the friends they name would enjoy together, and
   * none of them has finished. Titles they want come first, then titles like the ones they
   * liked. Only friends can be named, and only what each lets this viewer see is used.
   */
  forUs: protectedProcedure
    .input(
      z.object({
        usernames: z
          .array(z.string().max(100))
          .min(1)
          .max(MAX_GROUP - 1),
        /** Only titles of these media. None means any. */
        types: z.array(z.enum(mediaTypes)).max(mediaTypes.length).default([]),
        /** False to leave the asker out, and suggest for the named friends alone. */
        withMe: z.boolean().default(true),
      }),
    )
    .query(async ({ ctx, input }) => {
      const viewerId = ctx.session.user.id;
      const names = [...new Set(input.usernames.map((name) => name.toLowerCase()))];
      const otherIds = [];
      for (const name of names) {
        const otherId = await requireProfileOwner(ctx.db, name, viewerId);
        if (!(await areFriends(ctx.db, viewerId, otherId))) {
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "For us is for friends only.",
          });
        }
        otherIds.push(otherId);
      }
      return titlesForUs(ctx.db, viewerId, otherIds, input.types, input.withMe);
    }),
});
