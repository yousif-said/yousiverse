import { TRPCError } from "@trpc/server";
import {
  books,
  episodes,
  games,
  type MediaType,
  media,
  movies,
  seasons,
  tvShows,
} from "@yousiverse/db/schema";
import { and, asc, count, desc, eq, gt, isNotNull, sql } from "drizzle-orm";
import { z } from "zod";
import { ensureImported } from "../catalog/import";
import { type Context, protectedProcedure, router } from "../trpc";

const providerId = z.string().regex(/^\d{1,12}$/);
const openLibraryWorkId = z.string().regex(/^OL\d{1,12}W$/);
/** A season's or episode's number within its show or season. Specials are season 0. */
const positionNumber = z.number().int().min(0).max(10_000);

/** The stored title a page asks for, fetched from its provider when it is new or out of date. */
function titleId(ctx: Context, type: MediaType, providerId: string) {
  return ensureImported(ctx.db, { type, providerId }, { later: ctx.later });
}

const mediaFields = {
  id: media.id,
  providerId: media.providerId,
  title: media.title,
  overview: media.overview,
  releaseDate: media.releaseDate,
  releaseYear: media.releaseYear,
  posterUrl: media.posterUrl,
  backdropUrl: media.backdropUrl,
  artHue: media.artHue,
  artSaturation: media.artSaturation,
  posterAspect: media.posterAspect,
  genres: media.genres,
};

/** The show a season or an episode belongs to, with its artwork for the page's light and color. */
const showFields = {
  mediaId: media.id,
  title: media.title,
  posterUrl: media.posterUrl,
  backdropUrl: media.backdropUrl,
  artHue: media.artHue,
  artSaturation: media.artSaturation,
};

const episodeFields = {
  id: episodes.id,
  episodeNumber: episodes.episodeNumber,
  name: episodes.name,
  overview: episodes.overview,
  airDate: episodes.airDate,
  runtimeMinutes: episodes.runtimeMinutes,
  stillUrl: episodes.stillUrl,
};

export const mediaRouter = router({
  /** The titles most recently added to the catalog. */
  shelf: protectedProcedure.query(async ({ ctx }) => {
    const items = await ctx.db
      .select({
        id: media.id,
        type: media.type,
        title: media.title,
        releaseYear: media.releaseYear,
        providerId: media.providerId,
      })
      .from(media)
      .where(isNotNull(media.providerId))
      .orderBy(desc(media.createdAt), media.title)
      .limit(24);
    // The filter above guarantees an id; this narrows the type for callers.
    return items.flatMap((item) =>
      item.providerId ? { ...item, providerId: item.providerId } : [],
    );
  }),

  movie: protectedProcedure.input(z.object({ providerId })).query(async ({ ctx, input }) => {
    const mediaId = await titleId(ctx, "movie", input.providerId);
    const [movie] = await ctx.db
      .select({ ...mediaFields, tagline: movies.tagline, runtimeMinutes: movies.runtimeMinutes })
      .from(media)
      .innerJoin(movies, eq(movies.mediaId, media.id))
      .where(eq(media.id, mediaId));
    if (!movie) throw new TRPCError({ code: "NOT_FOUND" });
    return movie;
  }),

  game: protectedProcedure.input(z.object({ providerId })).query(async ({ ctx, input }) => {
    const mediaId = await titleId(ctx, "game", input.providerId);
    const [game] = await ctx.db
      .select({
        ...mediaFields,
        platforms: games.platforms,
        developers: games.developers,
        publishers: games.publishers,
      })
      .from(media)
      .innerJoin(games, eq(games.mediaId, media.id))
      .where(eq(media.id, mediaId));
    if (!game) throw new TRPCError({ code: "NOT_FOUND" });
    return game;
  }),

  /**
   * Open Library merges duplicate works, so the book returned can have a different
   * `providerId` from the one asked for. Callers should send visitors to the returned id.
   */
  book: protectedProcedure
    .input(z.object({ providerId: openLibraryWorkId }))
    .query(async ({ ctx, input }) => {
      const mediaId = await titleId(ctx, "book", input.providerId);
      const [book] = await ctx.db
        .select({ ...mediaFields, authors: books.authors, pageCount: books.pageCount })
        .from(media)
        .innerJoin(books, eq(books.mediaId, media.id))
        .where(eq(media.id, mediaId));
      if (!book) throw new TRPCError({ code: "NOT_FOUND" });
      return book;
    }),

  tvShow: protectedProcedure.input(z.object({ providerId })).query(async ({ ctx, input }) => {
    const mediaId = await titleId(ctx, "tv", input.providerId);
    const [[show], showSeasons] = await Promise.all([
      ctx.db
        .select({ ...mediaFields, tagline: tvShows.tagline, status: tvShows.status })
        .from(media)
        .innerJoin(tvShows, eq(tvShows.mediaId, media.id))
        .where(eq(media.id, mediaId)),
      ctx.db
        .select({
          seasonNumber: seasons.seasonNumber,
          name: seasons.name,
          airDate: seasons.airDate,
          posterUrl: seasons.posterUrl,
          episodeCount: count(episodes.id),
        })
        .from(seasons)
        .leftJoin(episodes, eq(episodes.seasonId, seasons.id))
        .where(eq(seasons.mediaId, mediaId))
        .groupBy(seasons.id)
        .orderBy(seasons.seasonNumber),
    ]);
    if (!show) throw new TRPCError({ code: "NOT_FOUND" });
    return { ...show, seasons: showSeasons };
  }),

  season: protectedProcedure
    .input(z.object({ providerId, seasonNumber: positionNumber }))
    .query(async ({ ctx, input }) => {
      const mediaId = await titleId(ctx, "tv", input.providerId);
      const [season] = await ctx.db
        .select({
          id: seasons.id,
          seasonNumber: seasons.seasonNumber,
          name: seasons.name,
          overview: seasons.overview,
          airDate: seasons.airDate,
          posterUrl: seasons.posterUrl,
          show: showFields,
        })
        .from(seasons)
        .innerJoin(media, eq(media.id, seasons.mediaId))
        .where(and(eq(seasons.mediaId, mediaId), eq(seasons.seasonNumber, input.seasonNumber)));
      if (!season) throw new TRPCError({ code: "NOT_FOUND" });

      const seasonEpisodes = await ctx.db
        .select(episodeFields)
        .from(episodes)
        .where(eq(episodes.seasonId, season.id))
        .orderBy(episodes.episodeNumber);
      return {
        ...season,
        show: { ...season.show, providerId: input.providerId },
        episodes: seasonEpisodes,
      };
    }),

  /**
   * Every season of a show with its episodes, in order, read from what is stored: the page that
   * shows them has already loaded the show. Empty for a title that has no seasons.
   */
  episodes: protectedProcedure
    .input(z.object({ mediaId: z.uuid() }))
    .query(async ({ ctx, input }) => {
      const rows = await ctx.db
        .select({
          seasonId: seasons.id,
          seasonNumber: seasons.seasonNumber,
          seasonName: seasons.name,
          episode: episodeFields,
        })
        .from(seasons)
        .leftJoin(episodes, eq(episodes.seasonId, seasons.id))
        .where(eq(seasons.mediaId, input.mediaId))
        .orderBy(asc(seasons.seasonNumber), asc(episodes.episodeNumber));

      type Episode = NonNullable<(typeof rows)[number]["episode"]>;
      const bySeason = new Map<
        number,
        { id: string; seasonNumber: number; name: string; episodes: Episode[] }
      >();
      for (const { seasonId, seasonNumber, seasonName, episode } of rows) {
        const season = bySeason.get(seasonNumber) ?? {
          id: seasonId,
          seasonNumber,
          name: seasonName,
          episodes: [],
        };
        if (episode) season.episodes.push(episode);
        bySeason.set(seasonNumber, season);
      }
      return [...bySeason.values()];
    }),

  /**
   * One episode, with the episodes before and after it. Those cross from one season into the
   * next, so the last episode of a season leads to the first of the one after. Specials
   * (season 0) only lead to other specials.
   */
  episode: protectedProcedure
    .input(z.object({ providerId, seasonNumber: positionNumber, episodeNumber: positionNumber }))
    .query(async ({ ctx, input }) => {
      const mediaId = await titleId(ctx, "tv", input.providerId);
      const [episode] = await ctx.db
        .select({
          ...episodeFields,
          season: { seasonNumber: seasons.seasonNumber, name: seasons.name },
          show: showFields,
        })
        .from(episodes)
        .innerJoin(seasons, eq(seasons.id, episodes.seasonId))
        .innerJoin(media, eq(media.id, seasons.mediaId))
        .where(
          and(
            eq(seasons.mediaId, mediaId),
            eq(seasons.seasonNumber, input.seasonNumber),
            eq(episodes.episodeNumber, input.episodeNumber),
          ),
        );
      if (!episode) throw new TRPCError({ code: "NOT_FOUND" });

      const { show, ...found } = episode;
      const position = sql`(${seasons.seasonNumber}, ${episodes.episodeNumber})`;
      const here = sql`(${input.seasonNumber}::int, ${input.episodeNumber}::int)`;
      const neighbor = async (side: "before" | "after") => {
        const [found] = await ctx.db
          .select({ seasonNumber: seasons.seasonNumber, episodeNumber: episodes.episodeNumber })
          .from(episodes)
          .innerJoin(seasons, eq(seasons.id, episodes.seasonId))
          .where(
            and(
              eq(seasons.mediaId, mediaId),
              input.seasonNumber === 0 ? eq(seasons.seasonNumber, 0) : gt(seasons.seasonNumber, 0),
              side === "before" ? sql`${position} < ${here}` : sql`${position} > ${here}`,
            ),
          )
          .orderBy(
            ...(side === "before"
              ? [desc(seasons.seasonNumber), desc(episodes.episodeNumber)]
              : [asc(seasons.seasonNumber), asc(episodes.episodeNumber)]),
          )
          .limit(1);
        return found ?? null;
      };
      const [previous, next] = await Promise.all([neighbor("before"), neighbor("after")]);
      return {
        ...found,
        show: { ...show, providerId: input.providerId },
        /** Null at the very start and the very end of the show. */
        previous,
        next,
      };
    }),
});
