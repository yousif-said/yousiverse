import type { Database } from "@yousiverse/db";
import {
  episodeWatches,
  libraryEntries,
  MAX_RATING,
  profiles,
  ratings,
  type Visibility,
} from "@yousiverse/db/schema";
import { eq, inArray } from "drizzle-orm";
import { z } from "zod";

export type Writer = Pick<Database, "select" | "insert" | "update" | "delete">;

export const MAX_REVIEW_LENGTH = 10_000;

export const ratingValue = z.number().int().min(0).max(MAX_RATING);

export async function usualVisibility(db: Writer, userId: string): Promise<Visibility> {
  const [profile] = await db
    .select({ usual: profiles.defaultVisibility })
    .from(profiles)
    .where(eq(profiles.userId, userId));
  return profile?.usual ?? "public";
}

export async function watchEpisode(
  tx: Writer,
  userId: string,
  episode: { id: string; mediaId: string },
  visibility?: Visibility,
): Promise<boolean> {
  const marked = await tx
    .insert(episodeWatches)
    .values({ userId, episodeId: episode.id })
    .onConflictDoNothing({ target: [episodeWatches.userId, episodeWatches.episodeId] })
    .returning({ id: episodeWatches.episodeId });
  await startShow(tx, userId, episode.mediaId, visibility);
  return marked.length > 0;
}

export async function startShow(
  tx: Writer,
  userId: string,
  mediaId: string,
  visibility?: Visibility,
): Promise<void> {
  await tx
    .insert(libraryEntries)
    .values({
      userId,
      mediaId,
      status: "in_progress",
      visibility: visibility ?? (await usualVisibility(tx, userId)),
    })
    .onConflictDoUpdate({
      target: [libraryEntries.userId, libraryEntries.mediaId],
      set: { status: "in_progress", updatedAt: new Date() },
      setWhere: eq(libraryEntries.status, "want"),
    });
}

type Rated = { mediaId: string; episodeId: string | null };

const OPENNESS: Visibility[] = ["public", "friends", "private"];
const narrower = (a: Visibility, b: Visibility) =>
  OPENNESS.indexOf(a) > OPENNESS.indexOf(b) ? a : b;

export async function finish(
  tx: Writer,
  userId: string,
  { mediaId, episodeId }: Rated,
  atMost: Visibility = "public",
  knownUsual?: Visibility,
) {
  const visibility = narrower(knownUsual ?? (await usualVisibility(tx, userId)), atMost);
  if (episodeId) {
    const watched = await watchEpisode(tx, userId, { id: episodeId, mediaId }, visibility);
    return { finished: false, watched };
  }
  const moved = await tx
    .insert(libraryEntries)
    .values({
      userId,
      mediaId,
      status: "finished",
      visibility,
      finishedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [libraryEntries.userId, libraryEntries.mediaId],
      set: { status: "finished", finishedAt: new Date(), updatedAt: new Date() },
      setWhere: inArray(libraryEntries.status, ["want", "in_progress"]),
    })
    .returning({ id: libraryEntries.id });
  return { finished: moved.length > 0, watched: false };
}

export async function saveRating(tx: Writer, userId: string, rated: Rated, value: number) {
  await tx
    .insert(ratings)
    .values({ userId, ...rated, value })
    .onConflictDoUpdate({
      target: [ratings.userId, ratings.mediaId, ratings.episodeId],
      set: { value, updatedAt: new Date() },
    });
}
