import { TRPCError } from "@trpc/server";
import {
  creatorCredits,
  creators,
  libraryEntries,
  media,
  mediaCredits,
  ratings,
} from "@yousiverse/db/schema";
import * as openLibrary from "@yousiverse/integrations/open-library";
import { and, asc, countDistinct, desc, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { CREATOR_KINDS, ensureCreator, kindOf } from "../creators/store";
import { remembered } from "../shared-cache";
import { protectedProcedure, router } from "../trpc";

const TITLES_TO_BE_LISTED = 3;
const MOST_LISTED = 60;

const NAME_KEPT_SECONDS = 24 * 60 * 60;

const creatorInput = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("person"), id: z.string().regex(/^\d{1,12}$/) }),
  z.object({ kind: z.literal("author"), id: z.string().regex(/^OL\d{1,12}A$/) }),
]);

const whenOut = (credit: { releaseDate: string | null; releaseYear: number | null }) =>
  credit.releaseDate ?? (credit.releaseYear ? `${credit.releaseYear}-01-01` : "9999");

export const creatorsRouter = router({
  get: protectedProcedure.input(creatorInput).query(async ({ ctx, input }) => {
    const userId = ctx.session.user.id;
    const creatorId = await ensureCreator(ctx.db, input.kind, input.id, { later: ctx.later });
    const [[creator], credits] = await Promise.all([
      ctx.db
        .select({
          id: creators.providerId,
          name: creators.name,
          knownFor: creators.knownFor,
          photoUrl: creators.photoUrl,
        })
        .from(creators)
        .where(eq(creators.id, creatorId)),
      ctx.db
        .select({
          type: creatorCredits.type,
          providerId: creatorCredits.providerId,
          title: creatorCredits.title,
          releaseYear: creatorCredits.releaseYear,
          releaseDate: creatorCredits.releaseDate,
          posterUrl: creatorCredits.posterUrl,
          backdropUrl: creatorCredits.backdropUrl,
          roles: creatorCredits.roles,
          status: libraryEntries.status,
          rating: ratings.value,
        })
        .from(creatorCredits)
        .leftJoin(
          media,
          and(
            eq(media.provider, CREATOR_KINDS[input.kind]),
            eq(media.type, creatorCredits.type),
            eq(media.providerId, creatorCredits.providerId),
          ),
        )
        .leftJoin(
          libraryEntries,
          and(eq(libraryEntries.mediaId, media.id), eq(libraryEntries.userId, userId)),
        )
        .leftJoin(
          ratings,
          and(eq(ratings.mediaId, media.id), eq(ratings.userId, userId), isNull(ratings.episodeId)),
        )
        .where(eq(creatorCredits.creatorId, creatorId)),
    ]);
    if (!creator) throw new TRPCError({ code: "NOT_FOUND" });
    return {
      ...creator,
      kind: input.kind,
      credits: credits.sort(
        (a, b) => whenOut(b).localeCompare(whenOut(a)) || a.title.localeCompare(b.title),
      ),
    };
  }),

  mine: protectedProcedure.query(async ({ ctx }) => {
    const titles = countDistinct(libraryEntries.mediaId);
    const listed = await ctx.db
      .select({
        provider: creators.provider,
        id: creators.providerId,
        name: creators.name,
        knownFor: creators.knownFor,
        photoUrl: creators.photoUrl,
        titles,
        finished: sql<number>`count(distinct ${libraryEntries.mediaId}) filter (where ${libraryEntries.status} = 'finished')::int`,
      })
      .from(libraryEntries)
      .innerJoin(mediaCredits, eq(mediaCredits.mediaId, libraryEntries.mediaId))
      .innerJoin(creators, eq(creators.id, mediaCredits.creatorId))
      .where(eq(libraryEntries.userId, ctx.session.user.id))
      .groupBy(creators.id)
      .having(sql`${titles} >= ${TITLES_TO_BE_LISTED}`)
      .orderBy(desc(titles), asc(creators.name))
      .limit(MOST_LISTED);
    return listed.map(({ provider, ...creator }) => ({ ...creator, kind: kindOf(provider) }));
  }),

  ofTitle: protectedProcedure
    .input(z.object({ mediaId: z.uuid() }))
    .query(async ({ ctx, input }) => {
      const credited = await ctx.db
        .select({
          provider: creators.provider,
          id: creators.providerId,
          name: creators.name,
          photoUrl: creators.photoUrl,
          job: mediaCredits.job,
          character: mediaCredits.character,
        })
        .from(mediaCredits)
        .innerJoin(creators, eq(creators.id, mediaCredits.creatorId))
        .where(eq(mediaCredits.mediaId, input.mediaId))
        .orderBy(asc(mediaCredits.position));
      return credited.map(({ provider, ...maker }) => ({ ...maker, kind: kindOf(provider) }));
    }),

  authorNamed: protectedProcedure
    .input(z.object({ name: z.string().trim().min(1).max(100) }))
    .query(async ({ ctx, input }) => {
      const [stored] = await ctx.db
        .select({ key: creators.providerId })
        .from(creators)
        .where(
          and(
            eq(creators.provider, CREATOR_KINDS.author),
            sql`lower(${creators.name}) = ${input.name.toLowerCase()}`,
          ),
        )
        .orderBy(sql`${creators.syncedAt} desc nulls last`)
        .limit(1);
      if (stored) return { key: stored.key };
      const key = await remembered(
        `open-library-author-named:${input.name.toLowerCase()}`,
        NAME_KEPT_SECONDS,
        () => openLibrary.findAuthor(input.name),
      );
      return { key };
    }),
});
