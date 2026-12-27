import { TRPCError } from "@trpc/server";
import {
  episodes,
  episodeWatches,
  libraryEntries,
  libraryStatuses,
  media,
  mediaTypes,
  ratings,
  reviewReplies,
  reviews,
  seasons,
  visibilities,
} from "@yousiverse/db/schema";
import { and, asc, count, desc, eq, inArray, isNull, lte, sql } from "drizzle-orm";
import { z } from "zod";
import { isUnreleased } from "../calendar/dates";
import { ensureImported } from "../catalog/import";
import { eachWord, genreInput, genreOfSlug, genresOf, holdsGenre } from "../genres";
import { progressFor } from "../progress";
import {
  deleteVerdict,
  MAX_REVIEW_LENGTH,
  notOutYet,
  ratingValue,
  titleRatingOf,
  titleReviewOf,
  usualVisibility,
} from "../saving";
import { resolveTarget } from "../targets";
import { hasPage, releasedIn, titleSummary, withPages } from "../titles";
import { protectedProcedure, router } from "../trpc";
import { ERA_SLUGS } from "../words";

const mediaId = z.uuid();
const MAX_TITLES_ASKED = 300;
const MAX_TITLES_ADDED = 60;
const PER_STATUS = 60;
const MAX_PER_STATUS = 3000;

const verdictInTheWay = () =>
  new TRPCError({ code: "CONFLICT", message: "This will also delete your rating and review" });

export const librarySorts = ["recent", "title", "rating", "lowest", "year"] as const;

export const libraryRouter = router({
  entry: protectedProcedure.input(z.object({ mediaId })).query(async ({ ctx, input }) => {
    const userId = ctx.session.user.id;
    const [[entry], progress] = await Promise.all([
      ctx.db
        .select({ status: libraryEntries.status, visibility: libraryEntries.visibility })
        .from(libraryEntries)
        .where(and(eq(libraryEntries.userId, userId), eq(libraryEntries.mediaId, input.mediaId))),
      progressFor(ctx.db, userId, [input.mediaId]),
    ]);
    if (!entry) return null;
    return { ...entry, progress: progress.get(input.mediaId) ?? null };
  }),

  verdict: protectedProcedure.input(z.object({ mediaId })).query(async ({ ctx, input }) => {
    const userId = ctx.session.user.id;
    const [[rated], [review]] = await Promise.all([
      ctx.db
        .select({ value: ratings.value })
        .from(ratings)
        .where(titleRatingOf(userId, input.mediaId)),
      ctx.db
        .select({
          replies: sql<number>`(select count(*)::int from ${reviewReplies} where ${reviewReplies.reviewId} = ${reviews.id})`,
        })
        .from(reviews)
        .where(titleReviewOf(userId, input.mediaId)),
    ]);
    return { rated: rated !== undefined, review: review ?? null };
  }),

  save: protectedProcedure
    .input(
      z.object({
        mediaId,
        status: z.enum(libraryStatuses),
        visibility: z.enum(visibilities).optional(),
        rating: ratingValue.optional(),
        deleteVerdict: z.boolean().default(false),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const [title] = await ctx.db
        .select({
          releaseDate: media.releaseDate,
          releaseYear: media.releaseYear,
        })
        .from(media)
        .where(eq(media.id, input.mediaId));
      if (!title) throw new TRPCError({ code: "NOT_FOUND" });

      if (input.rating !== undefined && input.status !== "finished" && input.status !== "dropped") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Only titles you finished or didn't finish can be rated",
        });
      }

      return ctx.db.transaction(async (tx) => {
        const [before] = await tx
          .select({
            status: libraryEntries.status,
            visibility: libraryEntries.visibility,
            finishedAt: libraryEntries.finishedAt,
          })
          .from(libraryEntries)
          .where(and(eq(libraryEntries.userId, userId), eq(libraryEntries.mediaId, input.mediaId)))
          .for("update");
        const moving = before?.status !== input.status;
        if (moving && input.status !== "want" && isUnreleased(title)) throw notOutYet();

        // Only a title that is finished, or was given up on, has a rating and a review.
        let removed = null;
        if (moving && (input.status === "want" || input.status === "in_progress")) {
          const verdict = await deleteVerdict(tx, userId, input.mediaId);
          if ((verdict.rating !== null || verdict.review) && !input.deleteVerdict) {
            throw verdictInTheWay();
          }
          if (before) removed = { ...before, ...verdict };
        }

        if (input.rating !== undefined) {
          await tx
            .insert(ratings)
            .values({ userId, mediaId: input.mediaId, value: input.rating })
            .onConflictDoUpdate({
              target: [ratings.userId, ratings.mediaId, ratings.episodeId],
              set: { value: input.rating, updatedAt: new Date() },
            });
        } else if (input.status === "finished") {
          if ((await tx.$count(ratings, titleRatingOf(userId, input.mediaId))) === 0) {
            throw new TRPCError({
              code: "PRECONDITION_FAILED",
              message: "Rate to mark it finished",
            });
          }
        }

        const [entry] = await tx
          .insert(libraryEntries)
          .values({
            userId,
            mediaId: input.mediaId,
            status: input.status,
            visibility: input.visibility ?? (await usualVisibility(tx, userId)),
            finishedAt: input.status === "finished" ? new Date() : null,
          })
          .onConflictDoUpdate({
            target: [libraryEntries.userId, libraryEntries.mediaId],
            set: {
              status: input.status,
              visibility: input.visibility,
              finishedAt:
                input.status === "finished"
                  ? sql`coalesce(${libraryEntries.finishedAt}, now())`
                  : null,
              updatedAt: new Date(),
            },
          })
          .returning({ status: libraryEntries.status, visibility: libraryEntries.visibility });
        if (!entry) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        return { ...entry, removed };
      });
    }),

  ensure: protectedProcedure
    .input(z.object({ type: z.enum(mediaTypes), providerId: z.string().min(1).max(20) }))
    .mutation(async ({ ctx, input }) => {
      const mediaId = await ensureImported(ctx.db, input, { later: ctx.later });
      return { mediaId };
    }),

  wantFound: protectedProcedure
    .input(z.object({ type: z.enum(mediaTypes), providerId: z.string().min(1).max(20) }))
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const found = await ensureImported(ctx.db, input);
      await ctx.db
        .insert(libraryEntries)
        .values({
          userId,
          mediaId: found,
          status: "want",
          visibility: await usualVisibility(ctx.db, userId),
        })
        .onConflictDoNothing({ target: [libraryEntries.userId, libraryEntries.mediaId] });
      return { mediaId: found };
    }),

  saveMany: protectedProcedure
    .input(
      z.object({
        mediaIds: z.array(mediaId).min(1).max(MAX_TITLES_ADDED),
        status: z.enum(libraryStatuses).exclude(["finished"]),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const titles = await ctx.db
        .select({ id: media.id })
        .from(media)
        .where(inArray(media.id, input.mediaIds));
      if (titles.length === 0) return { added: 0 };
      const visibility = await usualVisibility(ctx.db, ctx.session.user.id);
      const added = await ctx.db
        .insert(libraryEntries)
        .values(
          titles.map((title) => ({
            userId: ctx.session.user.id,
            mediaId: title.id,
            status: input.status,
            visibility,
          })),
        )
        .onConflictDoNothing({ target: [libraryEntries.userId, libraryEntries.mediaId] })
        .returning({ id: libraryEntries.id });
      return { added: added.length };
    }),

  remove: protectedProcedure
    .input(z.object({ mediaId, deleteVerdict: z.boolean().default(false) }))
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      return ctx.db.transaction(async (tx) => {
        const verdict = await deleteVerdict(tx, userId, input.mediaId);
        if (verdict.review && !input.deleteVerdict) throw verdictInTheWay();
        const [entry] = await tx
          .delete(libraryEntries)
          .where(and(eq(libraryEntries.userId, userId), eq(libraryEntries.mediaId, input.mediaId)))
          .returning({
            status: libraryEntries.status,
            visibility: libraryEntries.visibility,
            finishedAt: libraryEntries.finishedAt,
          });
        return entry ? { ...entry, ...verdict } : null;
      });
    }),

  restore: protectedProcedure
    .input(
      z.object({
        mediaId,
        status: z.enum(libraryStatuses),
        visibility: z.enum(visibilities),
        finishedAt: z.coerce.date().nullable().optional(),
        rating: ratingValue.nullable(),
        review: z
          .object({
            body: z.string().trim().min(1).max(MAX_REVIEW_LENGTH),
            visibility: z.enum(visibilities),
            spoiler: z.boolean().default(false),
          })
          .nullable(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { status, visibility, finishedAt, rating, review } = input;
      const { mediaId: titleId } = await resolveTarget(ctx.db, { mediaId: input.mediaId });
      const own = { userId: ctx.session.user.id, mediaId: titleId };
      if (status === "finished" && rating === null) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Rate to mark it finished" });
      }
      await ctx.db.transaction(async (tx) => {
        await tx
          .insert(libraryEntries)
          .values({ ...own, status, visibility, finishedAt })
          .onConflictDoUpdate({
            target: [libraryEntries.userId, libraryEntries.mediaId],
            set: { status, visibility, finishedAt: finishedAt ?? null, updatedAt: new Date() },
          });
        if (rating !== null) {
          await tx
            .insert(ratings)
            .values({ ...own, value: rating })
            .onConflictDoNothing();
        }
        if (review) {
          await tx
            .insert(reviews)
            .values({ ...own, ...review })
            .onConflictDoNothing();
        }
      });
    }),

  watchedEpisodes: protectedProcedure.input(z.object({ mediaId })).query(async ({ ctx, input }) => {
    const watched = await ctx.db
      .select({ episodeId: episodeWatches.episodeId })
      .from(episodeWatches)
      .innerJoin(episodes, eq(episodes.id, episodeWatches.episodeId))
      .innerJoin(seasons, eq(seasons.id, episodes.seasonId))
      .where(
        and(eq(episodeWatches.userId, ctx.session.user.id), eq(seasons.mediaId, input.mediaId)),
      );
    return watched.map((watch) => watch.episodeId);
  }),

  statuses: protectedProcedure
    .input(z.object({ mediaIds: z.array(mediaId).max(MAX_TITLES_ASKED) }))
    .query(async ({ ctx, input }) => {
      if (input.mediaIds.length === 0) return [];
      return ctx.db
        .select({ mediaId: libraryEntries.mediaId, status: libraryEntries.status })
        .from(libraryEntries)
        .where(
          and(
            eq(libraryEntries.userId, ctx.session.user.id),
            inArray(libraryEntries.mediaId, input.mediaIds),
          ),
        );
    }),

  genres: protectedProcedure
    .input(z.object({ type: z.enum(mediaTypes).optional() }).optional())
    .query(async ({ ctx, input }) => {
      const words = await ctx.db
        .selectDistinct({ word: eachWord(media.genres) })
        .from(libraryEntries)
        .innerJoin(media, eq(media.id, libraryEntries.mediaId))
        .where(
          and(
            eq(libraryEntries.userId, ctx.session.user.id),
            hasPage,
            input?.type && eq(media.type, input.type),
          ),
        );
      return genresOf(words.map(({ word }) => word));
    }),

  list: protectedProcedure
    .input(
      z
        .object({
          type: z.enum(mediaTypes).optional(),
          status: z.enum(libraryStatuses).optional(),
          sort: z.enum(librarySorts).optional(),
          genre: genreInput,
          era: z.enum(ERA_SLUGS).optional(),
          perStatus: z.number().int().min(1).max(MAX_PER_STATUS).optional(),
        })
        .optional(),
    )
    .query(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const recent = [desc(libraryEntries.updatedAt), asc(media.title)];
      const order = {
        recent,
        title: [asc(media.title)],
        rating: [sql`${ratings.value} desc nulls last`, ...recent],
        lowest: [sql`${ratings.value} asc nulls last`, ...recent],
        year: [sql`${media.releaseYear} desc nulls last`, asc(media.title)],
      }[input?.sort ?? "recent"];

      const perStatus = input?.perStatus ?? PER_STATUS;
      const genre = genreOfSlug(input?.genre);
      const narrowed = and(genre && holdsGenre(media.genres, genre), releasedIn(input?.era));
      const ranked = ctx.db
        .select({
          position:
            sql<number>`row_number() over (partition by ${libraryEntries.status} order by ${sql.join(order, sql`, `)})`.as(
              "position",
            ),
          overall: sql<number>`row_number() over (order by ${sql.join(order, sql`, `)})`.as(
            "overall",
          ),
          ...titleSummary,
          status: libraryEntries.status,
          visibility: libraryEntries.visibility,
          updatedAt: libraryEntries.updatedAt,
          rating: ratings.value,
        })
        .from(libraryEntries)
        .innerJoin(media, eq(media.id, libraryEntries.mediaId))
        .leftJoin(
          ratings,
          and(
            eq(ratings.userId, libraryEntries.userId),
            eq(ratings.mediaId, libraryEntries.mediaId),
            isNull(ratings.episodeId),
          ),
        )
        .where(
          and(
            eq(libraryEntries.userId, userId),
            hasPage,
            input?.type && eq(media.type, input.type),
            input?.status && eq(libraryEntries.status, input.status),
            narrowed,
          ),
        )
        .as("ranked");
      const [rows, counts] = await Promise.all([
        ctx.db
          .select()
          .from(ranked)
          // One more than is returned, which says whether a status has more to show.
          .where(lte(ranked.position, perStatus + 1))
          .orderBy(ranked.overall),
        ctx.db
          .select({ type: media.type, status: libraryEntries.status, count: count() })
          .from(libraryEntries)
          .innerJoin(media, eq(media.id, libraryEntries.mediaId))
          .where(and(eq(libraryEntries.userId, userId), hasPage, narrowed))
          .groupBy(media.type, libraryEntries.status),
      ]);

      const more = [
        ...new Set(rows.filter((row) => row.position > perStatus).map((row) => row.status)),
      ];
      const entries = withPages(
        rows
          .filter((row) => row.position <= perStatus)
          .map(({ position: _, overall: __, ...row }) => row),
      );
      const underWay = entries.filter((entry) => entry.status === "in_progress");
      const progress = await progressFor(
        ctx.db,
        userId,
        underWay.map((entry) => entry.mediaId),
      );
      return {
        entries: entries.map((entry) => ({
          ...entry,
          progress: progress.get(entry.mediaId) ?? null,
        })),
        counts,
        more,
      };
    }),
});
