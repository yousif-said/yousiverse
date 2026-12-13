import {
  episodes,
  follows,
  libraryEntries,
  lists,
  media,
  profiles,
  ratings,
  reviews,
  seasons,
} from "@yousiverse/db/schema";
import { and, desc, eq, inArray, isNull, notExists, type SQL, sql } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { z } from "zod";
import { shownName, shownPicture } from "../people";
import { spoilerKeptFrom } from "../spoilers";
import { titleSummary, withPages } from "../titles";
import { protectedProcedure, router } from "../trpc";
import { visibleToOthers } from "../visibility";
import { itemCount, withArtwork } from "./lists";

/** How many items one page of the feed shows. */
const FEED_LENGTH = 40;
// A page could be all one kind, and one more than a page shows whether anything older exists.
const PER_KIND = FEED_LENGTH + 1;
/** How many of a new list's titles are shown with it. */
const LIST_TITLES_SHOWN = 5;

/** The order activity of different kinds is listed in when it happened at the same instant. */
const KINDS = ["library", "review", "list"] as const;
type Kind = (typeof KINDS)[number];

/**
 * Where a page of the feed ended: the instant of its last item to the microsecond (the
 * database's precision, which a JavaScript date would lose), that item's kind, and its id.
 * Many items can share an instant, as when someone adds a shelf of titles at once.
 */
const pageMarker = z
  .string()
  .regex(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{6}\|(library|review|list)\|[0-9a-f-]{36}$/)
  .transform((marker) => {
    const [at, kind, id] = marker.split("|") as [string, Kind, string];
    return { at, kind, id };
  });
type PageMarker = z.output<typeof pageMarker>;

/** A moment as text that sorts in time order, to the microsecond. */
const instantOf = (at: AnyPgColumn) =>
  sql<string>`to_char(${at} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US')`;

/** Limits a query for one kind of activity to what comes after the marker in the feed's order. */
function after(marker: PageMarker | undefined, kind: Kind, at: AnyPgColumn, id: AnyPgColumn) {
  if (!marker) return undefined;
  const moment = sql`(${marker.at} || 'Z')::timestamptz`;
  const laterKind = KINDS.indexOf(kind) - KINDS.indexOf(marker.kind);
  if (laterKind > 0) return sql`${at} <= ${moment}`;
  if (laterKind < 0) return sql`${at} < ${moment}`;
  return sql`(${at}, ${id}) < (${moment}, ${marker.id}::uuid)`;
}

/** Newest first; at the same instant by kind, then by id, so the order is the same every time. */
const newestFirst = (at: AnyPgColumn, id: AnyPgColumn): SQL[] => [desc(at), desc(id)];

/** A title finished this soon after its review was finished by it, so the review says it all. */
export const SAME_ACT_MS = 60_000;

export const feedRouter = router({
  /**
   * What the people the signed-in person follows have lately added to their libraries,
   * reviewed, and made lists of, newest first. Only content the viewer may see is included:
   * a list comes with its first titles because the viewer may open that list.
   * `before` is the `olderThan` of the page before, and asks for the page after it.
   */
  following: protectedProcedure
    .input(z.object({ before: pageMarker.optional() }).optional())
    .query(async ({ ctx, input }) => {
      const viewerId = ctx.session.user.id;
      const before = input?.before;
      const followed = ctx.db
        .select({ id: follows.followedId })
        .from(follows)
        .where(eq(follows.followerId, viewerId));

      const [followedCount, libraryChanges, newReviews, newLists] = await Promise.all([
        ctx.db.$count(follows, eq(follows.followerId, viewerId)),
        ctx.db
          .select({
            id: libraryEntries.id,
            at: libraryEntries.updatedAt,
            instant: instantOf(libraryEntries.updatedAt),
            username: profiles.username,
            personName: shownName,
            personPicture: shownPicture,
            status: libraryEntries.status,
            // The person's rating of the title, in quarter points.
            rating: ratings.value,
            ...titleSummary,
          })
          .from(libraryEntries)
          .innerJoin(profiles, eq(profiles.userId, libraryEntries.userId))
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
              inArray(libraryEntries.userId, followed),
              visibleToOthers(viewerId, libraryEntries.userId, libraryEntries.visibility),
              after(before, "library", libraryEntries.updatedAt, libraryEntries.id),
              notExists(
                ctx.db
                  .select({ id: reviews.id })
                  .from(reviews)
                  .where(
                    and(
                      eq(reviews.userId, libraryEntries.userId),
                      eq(reviews.mediaId, libraryEntries.mediaId),
                      isNull(reviews.episodeId),
                      sql`${reviews.createdAt} > ${libraryEntries.updatedAt} - ${SAME_ACT_MS} * interval '1 millisecond'`,
                      visibleToOthers(viewerId, reviews.userId, reviews.visibility),
                    ),
                  ),
              ),
            ),
          )
          .orderBy(...newestFirst(libraryEntries.updatedAt, libraryEntries.id))
          .limit(PER_KIND),
        ctx.db
          .select({
            id: reviews.id,
            at: reviews.createdAt,
            instant: instantOf(reviews.createdAt),
            username: profiles.username,
            personName: shownName,
            personPicture: shownPicture,
            body: reviews.body,
            spoiler: reviews.spoiler,
            kept: spoilerKeptFrom(viewerId),
            rating: ratings.value,
            episodeName: episodes.name,
            episodeNumber: episodes.episodeNumber,
            seasonNumber: seasons.seasonNumber,
            ...titleSummary,
          })
          .from(reviews)
          .innerJoin(profiles, eq(profiles.userId, reviews.userId))
          .innerJoin(media, eq(media.id, reviews.mediaId))
          .leftJoin(episodes, eq(episodes.id, reviews.episodeId))
          .leftJoin(seasons, eq(seasons.id, episodes.seasonId))
          .leftJoin(
            ratings,
            and(
              eq(ratings.userId, reviews.userId),
              eq(ratings.mediaId, reviews.mediaId),
              sql`${ratings.episodeId} is not distinct from ${reviews.episodeId}`,
            ),
          )
          .where(
            and(
              inArray(reviews.userId, followed),
              visibleToOthers(viewerId, reviews.userId, reviews.visibility),
              after(before, "review", reviews.createdAt, reviews.id),
            ),
          )
          .orderBy(...newestFirst(reviews.createdAt, reviews.id))
          .limit(PER_KIND),
        ctx.db
          .select({
            id: lists.id,
            at: lists.createdAt,
            instant: instantOf(lists.createdAt),
            username: profiles.username,
            personName: shownName,
            personPicture: shownPicture,
            name: lists.name,
            itemCount,
          })
          .from(lists)
          .innerJoin(profiles, eq(profiles.userId, lists.userId))
          .where(
            and(
              inArray(lists.userId, followed),
              visibleToOthers(viewerId, lists.userId, lists.visibility),
              after(before, "list", lists.createdAt, lists.id),
            ),
          )
          .orderBy(...newestFirst(lists.createdAt, lists.id))
          .limit(PER_KIND),
      ]);

      const items = [
        ...withPages(libraryChanges).map((change) => ({ kind: "library" as const, ...change })),
        ...withPages(newReviews).map(({ episodeName, episodeNumber, seasonNumber, ...review }) => {
          // Set only for a review of one episode.
          const episode =
            episodeName !== null && episodeNumber !== null && seasonNumber !== null
              ? { name: episodeName, episodeNumber, seasonNumber }
              : null;
          return { kind: "review" as const, ...review, episode };
        }),
        ...(await withArtwork(ctx.db, newLists, LIST_TITLES_SHOWN)).map((list) => ({
          kind: "list" as const,
          ...list,
        })),
      ];
      items.sort(
        (a, b) =>
          b.instant.localeCompare(a.instant) ||
          KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) ||
          b.id.localeCompare(a.id),
      );

      const page = items.slice(0, FEED_LENGTH);
      const last = page.at(-1);
      return {
        followedCount,
        items: page.map(({ instant: _, ...item }) => item),
        /** Pass as `before` for the next page. Null when nothing older is left. */
        olderThan:
          last && items.length > FEED_LENGTH ? `${last.instant}|${last.kind}|${last.id}` : null,
      };
    }),
});
