import type { Database } from "@yousiverse/db";
import {
  follows,
  libraryEntries,
  media,
  profiles,
  ratings,
  similarTitles,
} from "@yousiverse/db/schema";
import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, or } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { shownName } from "../people";
import { titleSummary, withPages } from "../titles";
import { notBlocked, visibleToOthers } from "../visibility";
import { ensureSimilar } from "./similar";

/** A title counts as liked from 7 out of 10, in quarter points. */
const LIKED_FROM = 28;
/** How many people "For us" can be for, the asker included. */
export const MAX_GROUP = 6;
const MAX_WANTED = 12;
const MAX_SUGGESTED = 12;
/** How many liked titles suggestions are drawn from. Each can cost one provider request. */
const MAX_SEEDS = 6;

const keyOf = (title: { type: string; providerId: string | null }) =>
  `${title.type}:${title.providerId}`;

/** The asker's friends, by username: the people "For us" can be for. */
export async function friendsOf(db: Database, userId: string) {
  const back = alias(follows, "back");
  return db
    .select({ userId: profiles.userId, username: profiles.username, name: shownName })
    .from(follows)
    .innerJoin(back, and(eq(back.followerId, follows.followedId), eq(back.followedId, userId)))
    .innerJoin(profiles, eq(profiles.userId, follows.followedId))
    .where(and(eq(follows.followerId, userId), notBlocked(userId, follows.followedId)))
    .orderBy(asc(profiles.username));
}

/**
 * What a group would enjoy together and none of them has finished: first the titles they want,
 * the ones more of them want first, then titles like the ones they rated highly. A title any
 * of them finished or dropped is never offered. Everything known about the others comes from
 * the library entries the asker may see.
 */
export async function titlesForUs(db: Database, viewerId: string, otherIds: string[]) {
  const group = [viewerId, ...otherIds];
  const mayRead = or(
    eq(libraryEntries.userId, viewerId),
    visibleToOthers(viewerId, libraryEntries.userId, libraryEntries.visibility),
  );
  const [entries, liked] = await Promise.all([
    db
      .select({
        username: profiles.username,
        mediaId: libraryEntries.mediaId,
        status: libraryEntries.status,
        type: media.type,
        providerId: media.providerId,
      })
      .from(libraryEntries)
      .innerJoin(media, eq(media.id, libraryEntries.mediaId))
      .innerJoin(profiles, eq(profiles.userId, libraryEntries.userId))
      .where(and(inArray(libraryEntries.userId, group), mayRead)),
    db
      .select({
        ...titleSummary,
        userId: ratings.userId,
        username: profiles.username,
        rating: ratings.value,
      })
      .from(ratings)
      .innerJoin(media, eq(media.id, ratings.mediaId))
      .innerJoin(profiles, eq(profiles.userId, ratings.userId))
      // A rating counts only where its library entry is one the asker may see.
      .innerJoin(
        libraryEntries,
        and(eq(libraryEntries.userId, ratings.userId), eq(libraryEntries.mediaId, ratings.mediaId)),
      )
      .where(
        and(
          inArray(ratings.userId, group),
          isNull(ratings.episodeId),
          gte(ratings.value, LIKED_FROM),
          isNotNull(media.providerId),
          mayRead,
        ),
      )
      .orderBy(desc(ratings.value), desc(ratings.updatedAt), asc(media.id)),
  ]);

  const over = new Set(
    entries
      .filter((entry) => entry.status === "finished" || entry.status === "dropped")
      .map((entry) => entry.mediaId),
  );
  const wanters = new Map<string, string[]>();
  for (const entry of entries) {
    if (entry.status !== "want" || over.has(entry.mediaId)) continue;
    wanters.set(entry.mediaId, [...(wanters.get(entry.mediaId) ?? []), entry.username]);
  }
  const mostWanted = [...wanters]
    .sort(([, a], [, b]) => b.length - a.length)
    .slice(0, MAX_WANTED)
    .map(([mediaId]) => mediaId);
  const found =
    mostWanted.length === 0
      ? []
      : withPages(
          await db
            .select(titleSummary)
            .from(media)
            .where(and(inArray(media.id, mostWanted), isNotNull(media.providerId))),
        );
  const wanted = found
    .map((title) => {
      const by = (wanters.get(title.mediaId) ?? []).sort();
      return { ...title, wantedBy: by, everyone: by.length === group.length };
    })
    .sort((a, b) => b.wantedBy.length - a.wantedBy.length || a.title.localeCompare(b.title));

  // One liked title from each person in turn, so nobody's taste crowds out the rest.
  const likedBy = group.map((userId) => withPages(liked.filter((like) => like.userId === userId)));
  const seeds: (typeof likedBy)[number] = [];
  for (
    let round = 0;
    seeds.length < MAX_SEEDS && likedBy.some((likes) => round < likes.length);
    round++
  ) {
    for (const likes of likedBy) {
      const like = likes[round];
      if (
        like &&
        seeds.length < MAX_SEEDS &&
        !seeds.some((seed) => seed.mediaId === like.mediaId)
      ) {
        seeds.push(like);
      }
    }
  }

  // One at a time: several of these can go to the same provider, which limits requests.
  let incomplete = false;
  for (const seed of seeds) {
    const source = { id: seed.mediaId, type: seed.type, providerId: seed.providerId };
    if (!(await ensureSimilar(db, source))) incomplete = true;
  }
  const similar =
    seeds.length === 0
      ? []
      : await db
          .select({
            mediaId: similarTitles.mediaId,
            type: similarTitles.type,
            providerId: similarTitles.providerId,
            title: similarTitles.title,
            releaseYear: similarTitles.releaseYear,
            posterUrl: similarTitles.posterUrl,
            backdropUrl: similarTitles.backdropUrl,
          })
          .from(similarTitles)
          .where(
            inArray(
              similarTitles.mediaId,
              seeds.map((seed) => seed.mediaId),
            ),
          )
          .orderBy(asc(similarTitles.position));

  // Anything any of them already has, in any status, is either over or listed above.
  const taken = new Set(entries.map(keyOf));
  const suggested = [];
  // Best matches first across the seeds, rather than all of one seed's before the next.
  for (const { mediaId, ...title } of similar) {
    if (taken.has(keyOf(title))) continue;
    taken.add(keyOf(title));
    const seed = seeds.find((candidate) => candidate.mediaId === mediaId);
    if (!seed) continue;
    suggested.push({
      ...title,
      /** The liked title this is like, who liked it, and their rating in quarter points. */
      because: { title: seed.title, username: seed.username, rating: seed.rating },
    });
    if (suggested.length === MAX_SUGGESTED) break;
  }

  return { wanted, suggested, incomplete };
}
