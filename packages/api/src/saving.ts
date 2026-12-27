import { TRPCError } from "@trpc/server";
import type { Database } from "@yousiverse/db";
import {
  episodeWatches,
  libraryEntries,
  MAX_RATING,
  media,
  profiles,
  ratings,
  reviews,
  type Visibility,
} from "@yousiverse/db/schema";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import { isUnreleased } from "./calendar/dates";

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

export const titleRatingOf = (userId: string, mediaId: string) =>
  and(eq(ratings.userId, userId), eq(ratings.mediaId, mediaId), isNull(ratings.episodeId));

export const titleReviewOf = (userId: string, mediaId: string) =>
  and(eq(reviews.userId, userId), eq(reviews.mediaId, mediaId), isNull(reviews.episodeId));

/** Deletes what a person made of a title, and returns it so it can be put back. */
export async function deleteVerdict(tx: Writer, userId: string, mediaId: string) {
  const [review] = await tx
    .delete(reviews)
    .where(titleReviewOf(userId, mediaId))
    .returning({ body: reviews.body, visibility: reviews.visibility, spoiler: reviews.spoiler });
  const [rated] = await tx
    .delete(ratings)
    .where(titleRatingOf(userId, mediaId))
    .returning({ value: ratings.value });
  return { rating: rated?.value ?? null, review: review ?? null };
}

export const notOutYet = () =>
  new TRPCError({ code: "BAD_REQUEST", message: "This isn't out yet, so you can only want it" });

export async function requireReleased(db: Writer, mediaId: string) {
  const [title] = await db
    .select({ releaseDate: media.releaseDate, releaseYear: media.releaseYear })
    .from(media)
    .where(eq(media.id, mediaId));
  if (title && isUnreleased(title)) throw notOutYet();
}
