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

/** A transaction, or the database itself: what a step of a save is given to write through. */
export type Writer = Pick<Database, "select" | "insert" | "update" | "delete">;

/** The longest review kept, in characters. */
export const MAX_REVIEW_LENGTH = 10_000;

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

/** Puts a show in progress unless the person has already said something else about it. */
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

/** From the most open to the least. */
const OPENNESS: Visibility[] = ["public", "friends", "private"];
const narrower = (a: Visibility, b: Visibility) =>
  OPENNESS.indexOf(a) > OPENNESS.indexOf(b) ? a : b;

/**
 * Finishes what was rated or reviewed: a title becomes finished in the person's library, unless
 * they gave up on it, which it stays, and an episode is marked watched. Says which of the two
 * this changed. A title new to the library is never shown to more people than `atMost`, so a
 * private review does not give itself away.
 */
export async function finish(
  tx: Writer,
  userId: string,
  { mediaId, episodeId }: Rated,
  atMost: Visibility = "public",
) {
  const visibility = narrower(await usualVisibility(tx, userId), atMost);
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

/** Stores a person's rating of a title or an episode, in place of any they gave it before. */
export async function saveRating(tx: Writer, userId: string, rated: Rated, value: number) {
  await tx
    .insert(ratings)
    .values({ userId, ...rated, value })
    .onConflictDoUpdate({
      target: [ratings.userId, ratings.mediaId, ratings.episodeId],
      set: { value, updatedAt: new Date() },
    });
}
