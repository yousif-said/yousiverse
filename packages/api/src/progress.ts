import type { Database } from "@yousiverse/db";
import { episodes, episodeWatches, media, seasons } from "@yousiverse/db/schema";
import { and, eq, gt, inArray, sql } from "drizzle-orm";

export type NextEpisode = {
  seasonNumber: number;
  episodeNumber: number;
  name: string;
  airDate: string | null;
  inSeason: number;
  watchedInSeason: number;
};

export type Progress = {
  kind: "episodes";
  watched: number;
  total: number;
  next: NextEpisode | null;
};

export async function progressFor(
  db: Database,
  userId: string,
  mediaIds: string[],
): Promise<Map<string, Progress>> {
  if (mediaIds.length === 0) return new Map();

  const ofShow = sql`(partition by ${seasons.mediaId})`;
  const ofSeason = sql`(partition by ${episodes.seasonId})`;
  const each = db
    .select({
      mediaId: seasons.mediaId,
      seasonNumber: seasons.seasonNumber,
      episodeNumber: episodes.episodeNumber,
      name: episodes.name,
      airDate: episodes.airDate,
      isWatched: sql<boolean>`${episodeWatches.episodeId} is not null`.as("is_watched"),
      watched: sql<number>`(count(${episodeWatches.episodeId}) over ${ofShow})::int`.as("watched"),
      total: sql<number>`(count(*) over ${ofShow})::int`.as("total"),
      watchedInSeason: sql<number>`(count(${episodeWatches.episodeId}) over ${ofSeason})::int`.as(
        "watched_in_season",
      ),
      inSeason: sql<number>`(count(*) over ${ofSeason})::int`.as("in_season"),
    })
    .from(episodes)
    .innerJoin(seasons, eq(seasons.id, episodes.seasonId))
    .innerJoin(media, and(eq(media.id, seasons.mediaId), eq(media.type, "tv")))
    .leftJoin(
      episodeWatches,
      and(eq(episodeWatches.episodeId, episodes.id), eq(episodeWatches.userId, userId)),
    )
    .where(and(inArray(seasons.mediaId, mediaIds), gt(seasons.seasonNumber, 0)))
    .as("each_episode");

  // One row a show: its first unwatched episode, or any episode when all are watched.
  const shows = await db
    .selectDistinctOn([each.mediaId])
    .from(each)
    .where(gt(each.watched, 0))
    .orderBy(each.mediaId, each.isWatched, each.seasonNumber, each.episodeNumber);

  return new Map(
    shows.map(({ mediaId, isWatched, watched, total, ...next }) => [
      mediaId,
      { kind: "episodes", watched, total, next: isWatched ? null : next },
    ]),
  );
}
