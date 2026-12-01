import type { Database } from "@yousiverse/db";
import {
  episodeWatches,
  libraryEntries,
  MAX_RATING,
  profiles,
  type Visibility,
} from "@yousiverse/db/schema";
import { eq } from "drizzle-orm";
import { z } from "zod";

/** A transaction, or the database itself: what a step of a save is given to write through. */
export type Writer = Pick<Database, "select" | "insert" | "update" | "delete">;

/** Ratings are whole numbers of quarter points: 33 is shown as 8.25. */
export const ratingValue = z.number().int().min(0).max(MAX_RATING);

/**
 * Who sees something new of this person's when they did not say: the choice they made at their
 * first save, or everyone until they have made one.
 */
export async function usualVisibility(db: Writer, userId: string): Promise<Visibility> {
  const [profile] = await db
    .select({ usual: profiles.defaultVisibility })
    .from(profiles)
    .where(eq(profiles.userId, userId));
  return profile?.usual ?? "public";
}

/**
 * Marks an episode watched. Watching an episode of a show that is not in the library, or is
 * only wanted, puts the show in progress; any other status is left alone. Returns whether the
 * episode was not already marked.
 */
export async function watchEpisode(
  tx: Writer,
  userId: string,
  episode: { id: string; mediaId: string },
): Promise<boolean> {
  const marked = await tx
    .insert(episodeWatches)
    .values({ userId, episodeId: episode.id })
    .onConflictDoNothing({ target: [episodeWatches.userId, episodeWatches.episodeId] })
    .returning({ id: episodeWatches.episodeId });
  await startShow(tx, userId, episode.mediaId);
  return marked.length > 0;
}

/** Puts a show in progress unless the person has already said something else about it. */
export async function startShow(tx: Writer, userId: string, mediaId: string): Promise<void> {
  await tx
    .insert(libraryEntries)
    .values({
      userId,
      mediaId,
      status: "in_progress",
      visibility: await usualVisibility(tx, userId),
    })
    .onConflictDoUpdate({
      target: [libraryEntries.userId, libraryEntries.mediaId],
      set: { status: "in_progress", updatedAt: new Date() },
      setWhere: eq(libraryEntries.status, "want"),
    });
}
