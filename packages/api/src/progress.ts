import type { Database } from "@yousiverse/db";
import { episodes, episodeWatches, media, seasons } from "@yousiverse/db/schema";
import { and, asc, eq, gt, inArray } from "drizzle-orm";

/** The episode a person is up to in a show: the first one they have not watched. */
export type NextEpisode = {
  seasonNumber: number;
  episodeNumber: number;
  name: string;
  /** Null when no date has been announced. */
  airDate: string | null;
  /** How many episodes its season has, and how many of them the person has watched. */
  inSeason: number;
  watchedInSeason: number;
};

/** How far a person is through a show. */
export type Progress = {
  kind: "episodes";
  watched: number;
  total: number;
  next: NextEpisode | null;
};

/**
 * How far one person is through each of these titles. Only shows have progress, counted in
 * watched episodes; a title is left out when there is nothing to say.
 * Specials (season 0) do not count toward a show.
 */
export async function progressFor(
  db: Database,
  userId: string,
  mediaIds: string[],
): Promise<Map<string, Progress>> {
  const progress = new Map<string, Progress>();
  if (mediaIds.length === 0) return progress;

  const showEpisodes = await db
    .select({
      mediaId: seasons.mediaId,
      seasonNumber: seasons.seasonNumber,
      episodeNumber: episodes.episodeNumber,
      name: episodes.name,
      airDate: episodes.airDate,
      watchedAt: episodeWatches.createdAt,
    })
    .from(episodes)
    .innerJoin(seasons, eq(seasons.id, episodes.seasonId))
    .innerJoin(media, and(eq(media.id, seasons.mediaId), eq(media.type, "tv")))
    .leftJoin(
      episodeWatches,
      and(eq(episodeWatches.episodeId, episodes.id), eq(episodeWatches.userId, userId)),
    )
    .where(and(inArray(seasons.mediaId, mediaIds), gt(seasons.seasonNumber, 0)))
    .orderBy(asc(seasons.mediaId), asc(seasons.seasonNumber), asc(episodes.episodeNumber));

  const byShow = new Map<string, typeof showEpisodes>();
  for (const episode of showEpisodes) {
    const all = byShow.get(episode.mediaId);
    if (all) all.push(episode);
    else byShow.set(episode.mediaId, [episode]);
  }
  for (const [mediaId, all] of byShow) {
    const watched = all.filter((episode) => episode.watchedAt !== null).length;
    if (watched === 0) continue;
    const upNext = all.find((episode) => episode.watchedAt === null);
    const season = upNext ? all.filter((e) => e.seasonNumber === upNext.seasonNumber) : [];
    progress.set(mediaId, {
      kind: "episodes",
      watched,
      total: all.length,
      next: upNext
        ? {
            seasonNumber: upNext.seasonNumber,
            episodeNumber: upNext.episodeNumber,
            name: upNext.name,
            airDate: upNext.airDate,
            inSeason: season.length,
            watchedInSeason: season.filter((episode) => episode.watchedAt !== null).length,
          }
        : null,
    });
  }
  return progress;
}
