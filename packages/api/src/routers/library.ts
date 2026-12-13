import { TRPCError } from "@trpc/server";
import {
  episodes,
  episodeWatches,
  libraryEntries,
  libraryStatuses,
  media,
  mediaTypes,
  ratings,
  reviews,
  seasons,
  visibilities,
} from "@yousiverse/db/schema";
import { and, asc, count, desc, eq, inArray, isNull, lte, sql } from "drizzle-orm";
import { z } from "zod";
import { usToday } from "../calendar/dates";
import { ensureImported } from "../catalog/import";
import { eachWord, genreInput, genreOfSlug, genresOf, holdsGenre } from "../genres";
import { progressFor } from "../progress";
import {
  MAX_REVIEW_LENGTH,
  ratingValue,
  startShow,
  usualVisibility,
  watchEpisode,
} from "../saving";
import { resolveTarget } from "../targets";
import { hasPage, titleSummary, withPages } from "../titles";
import { protectedProcedure, router } from "../trpc";

const mediaId = z.uuid();
const MAX_TITLES_ASKED = 300;
const MAX_TITLES_ADDED = 60;

const PER_STATUS = 60;
const MAX_PER_STATUS = 3000;

const reviewInTheWay = () =>
  new TRPCError({ code: "CONFLICT", message: "Your review would be deleted too." });

export const librarySorts = ["recent", "title", "rating", "year"] as const;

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

  save: protectedProcedure
    .input(
      z.object({
        mediaId,
        status: z.enum(libraryStatuses),
        visibility: z.enum(visibilities).optional(),

        rating: ratingValue.optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const [title] = await ctx.db
        .select({ id: media.id })
        .from(media)
        .where(eq(media.id, input.mediaId));
      if (!title) throw new TRPCError({ code: "NOT_FOUND" });

      if (input.rating !== undefined && input.status !== "finished" && input.status !== "dropped") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Only a finished or dropped title is saved with a rating.",
        });
      }

      return ctx.db.transaction(async (tx) => {
        if (input.rating !== undefined) {
          await tx
            .insert(ratings)
            .values({ userId, mediaId: input.mediaId, value: input.rating })
            .onConflictDoUpdate({
              target: [ratings.userId, ratings.mediaId, ratings.episodeId],
              set: { value: input.rating, updatedAt: new Date() },
            });
        } else if (input.status === "finished") {
          const ofTitle = and(
            eq(ratings.userId, userId),
            eq(ratings.mediaId, input.mediaId),
            isNull(ratings.episodeId),
          );
          if ((await tx.$count(ratings, ofTitle)) === 0) {
            throw new TRPCError({
              code: "PRECONDITION_FAILED",
              message: "Rate it to mark it finished.",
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
        return entry;
      });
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
    .input(z.object({ mediaId, deleteReview: z.boolean().default(false) }))
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      return ctx.db.transaction(async (tx) => {
        const [review] = await tx
          .delete(reviews)
          .where(
            and(
              eq(reviews.userId, userId),
              eq(reviews.mediaId, input.mediaId),
              isNull(reviews.episodeId),
            ),
          )
          .returning({ body: reviews.body, visibility: reviews.visibility });
        if (review && !input.deleteReview) throw reviewInTheWay();
        const [entry] = await tx
          .delete(libraryEntries)
          .where(and(eq(libraryEntries.userId, userId), eq(libraryEntries.mediaId, input.mediaId)))
          .returning({
            status: libraryEntries.status,
            visibility: libraryEntries.visibility,
            finishedAt: libraryEntries.finishedAt,
          });
        const [rated] = await tx
          .delete(ratings)
          .where(
            and(
              eq(ratings.userId, userId),
              eq(ratings.mediaId, input.mediaId),
              isNull(ratings.episodeId),
            ),
          )
          .returning({ value: ratings.value });
        return entry ? { ...entry, rating: rated?.value ?? null, review: review ?? null } : null;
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
          })
          .nullable(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { status, visibility, finishedAt, rating, review } = input;
      const { mediaId: titleId } = await resolveTarget(ctx.db, { mediaId: input.mediaId });
      const own = { userId: ctx.session.user.id, mediaId: titleId };
      await ctx.db.transaction(async (tx) => {
        await tx
          .insert(libraryEntries)
          .values({ ...own, status, visibility, finishedAt })
          .onConflictDoNothing();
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

  setWatched: protectedProcedure
    .input(
      z.object({
        episodeId: z.uuid(),
        watched: z.boolean(),
        deleteReview: z.boolean().default(false),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const [episode] = await ctx.db
        .select({ mediaId: seasons.mediaId })
        .from(episodes)
        .innerJoin(seasons, eq(seasons.id, episodes.seasonId))
        .where(eq(episodes.id, input.episodeId));
      if (!episode) throw new TRPCError({ code: "NOT_FOUND" });

      if (!input.watched) {
        return ctx.db.transaction(async (tx) => {
          const deleted = await tx
            .delete(reviews)
            .where(and(eq(reviews.userId, userId), eq(reviews.episodeId, input.episodeId)))
            .returning({ id: reviews.id });
          if (deleted.length > 0 && !input.deleteReview) throw reviewInTheWay();
          await tx
            .delete(episodeWatches)
            .where(
              and(eq(episodeWatches.userId, userId), eq(episodeWatches.episodeId, input.episodeId)),
            );
          const [removed] = await tx
            .delete(ratings)
            .where(and(eq(ratings.userId, userId), eq(ratings.episodeId, input.episodeId)))
            .returning({ value: ratings.value });
          return { rating: removed?.value ?? null };
        });
      }
      await ctx.db.transaction((tx) =>
        watchEpisode(tx, userId, { id: input.episodeId, mediaId: episode.mediaId }),
      );
      return { rating: null };
    }),

  setSeasonWatched: protectedProcedure
    .input(z.object({ seasonId: z.uuid(), watched: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const [season] = await ctx.db
        .select({ mediaId: seasons.mediaId })
        .from(seasons)
        .where(eq(seasons.id, input.seasonId));
      if (!season) throw new TRPCError({ code: "NOT_FOUND" });
      const ofSeason = ctx.db
        .select({ id: episodes.id })
        .from(episodes)
        .where(eq(episodes.seasonId, input.seasonId));

      if (!input.watched) {
        return ctx.db.transaction(async (tx) => {
          const cleared = await tx
            .delete(episodeWatches)
            .where(
              and(eq(episodeWatches.userId, userId), inArray(episodeWatches.episodeId, ofSeason)),
            )
            .returning({ id: episodeWatches.episodeId });
          await tx
            .delete(ratings)
            .where(and(eq(ratings.userId, userId), inArray(ratings.episodeId, ofSeason)));
          await tx
            .delete(reviews)
            .where(and(eq(reviews.userId, userId), inArray(reviews.episodeId, ofSeason)));
          return { changed: cleared.length };
        });
      }
      const aired = await ctx.db
        .select({ id: episodes.id })
        .from(episodes)
        .where(and(eq(episodes.seasonId, input.seasonId), lte(episodes.airDate, usToday())));
      if (aired.length === 0) return { changed: 0 };
      return ctx.db.transaction(async (tx) => {
        const marked = await tx
          .insert(episodeWatches)
          .values(aired.map((episode) => ({ userId, episodeId: episode.id })))
          .onConflictDoNothing({ target: [episodeWatches.userId, episodeWatches.episodeId] })
          .returning({ id: episodeWatches.episodeId });
        await startShow(tx, userId, season.mediaId);
        return { changed: marked.length };
      });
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
        year: [sql`${media.releaseYear} desc nulls last`, asc(media.title)],
      }[input?.sort ?? "recent"];

      const perStatus = input?.perStatus ?? PER_STATUS;
      const genre = genreOfSlug(input?.genre);
      const ofGenre = genre && holdsGenre(media.genres, genre);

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
            ofGenre,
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
          .where(and(eq(libraryEntries.userId, userId), hasPage, ofGenre))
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
