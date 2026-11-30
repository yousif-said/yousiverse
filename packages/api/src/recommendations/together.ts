import type { Database } from "@yousiverse/db";
import {
  follows,
  libraryEntries,
  type MediaType,
  media,
  profiles,
  ratings,
} from "@yousiverse/db/schema";
import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, lt, or } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { shownName } from "../people";
import { titleSummary, withPages } from "../titles";
import { notBlocked, visibleToOthers } from "../visibility";
import { DISLIKED_BELOW, groupScore, LIKED_FROM, mediumLeanings, scoreSimilar } from "./score";
import { ensureSimilarAll, readSimilar } from "./similar";

/** How many people "For us" can be for, the asker included. */
export const MAX_GROUP = 6;
const MAX_WANTED = 12;
const MAX_SUGGESTED = 12;
/**
 * How many liked titles suggestions are drawn from, shared evenly among the group, with at
 * least two each. Each can cost a provider request the first time anyone needs it.
 */
const MAX_SEEDS = 16;
const MIN_SEEDS_EACH = 2;
/** How many of each person's lowest-rated titles count against what is like them. */
const DISLIKED_EACH = 2;
/** How many of the liked titles behind a suggestion are named under it. */
const REASONS_SHOWN = 2;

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
 * What a group would enjoy together and none of them has finished.
 *
 * Suggestions are worked out for each person first: their best-rated titles vouch for what
 * their providers call similar and their lowest-rated count against it (see `score.ts`), and
 * each person's scores are scaled so their best match is 1, however much they have rated. A title's score for the group is then the
 * average of everyone's, raised a little for each extra person it suits, and held back when
 * it is of a medium one of them hardly keeps, and dropped when it is like what one of them
 * disliked more than like what the group liked (`groupScore`). Titles they want are listed too,
 * the ones more of them want first. A title any of them finished or dropped is never offered,
 * and `types`, when given, keeps both to those media. `withoutFavourites` names whoever has
 * rated nothing of those media highly, so the page can say whose taste the suggestions miss.
 * Everything known about the others comes from the library entries the asker may see.
 */
export async function titlesForUs(
  db: Database,
  viewerId: string,
  otherIds: string[],
  types: MediaType[] = [],
) {
  const group = [viewerId, ...otherIds];
  const mayRead = or(
    eq(libraryEntries.userId, viewerId),
    visibleToOthers(viewerId, libraryEntries.userId, libraryEntries.visibility),
  );
  const ofTypes = types.length > 0 ? inArray(media.type, types) : undefined;
  const [people, entries, liked] = await Promise.all([
    db
      .select({ userId: profiles.userId, username: profiles.username })
      .from(profiles)
      .where(inArray(profiles.userId, group)),
    db
      .select({
        userId: libraryEntries.userId,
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
          or(gte(ratings.value, LIKED_FROM), lt(ratings.value, DISLIKED_BELOW)),
          isNotNull(media.providerId),
          ofTypes,
          mayRead,
        ),
      )
      .orderBy(desc(ratings.value), desc(ratings.updatedAt), asc(media.id)),
  ]);

  // How much each of them goes for each medium, from everything of theirs the asker may see.
  const leaningsOf = group.map((userId) => {
    const counts: Partial<Record<MediaType, number>> = {};
    for (const entry of entries) {
      if (entry.userId === userId) counts[entry.type] = (counts[entry.type] ?? 0) + 1;
    }
    return mediumLeanings(counts);
  });
  const leaningsFor = (type: MediaType) => leaningsOf.map((leaning) => leaning(type));
  const wantedType = (type: MediaType) => types.length === 0 || types.includes(type);

  const over = new Set(
    entries
      .filter((entry) => entry.status === "finished" || entry.status === "dropped")
      .map((entry) => entry.mediaId),
  );
  const wanters = new Map<string, string[]>();
  for (const entry of entries) {
    if (entry.status !== "want" || over.has(entry.mediaId) || !wantedType(entry.type)) continue;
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
      return {
        ...title,
        wantedBy: by,
        everyone: by.length === group.length,
        keen: Math.min(...leaningsFor(title.type)),
      };
    })
    // More of them first; then what the least keen of them is keenest on.
    .sort(
      (a, b) =>
        b.wantedBy.length - a.wantedBy.length || b.keen - a.keen || a.title.localeCompare(b.title),
    )
    .map(({ keen: _keen, ...title }) => title);

  // Each person's best-rated titles, the same number each, so nobody's taste crowds out the
  // rest, and their few lowest-rated ones.
  const perPerson = Math.max(MIN_SEEDS_EACH, Math.floor(MAX_SEEDS / group.length));
  const seedsOf = group.map((userId) => {
    const theirs = withPages(liked.filter((like) => like.userId === userId));
    const favourites = theirs.filter((seed) => seed.rating >= LIKED_FROM).slice(0, perPerson);
    const disliked = theirs
      .filter((seed) => seed.rating < DISLIKED_BELOW)
      .slice(-DISLIKED_EACH)
      .filter((seed) => !favourites.some((favourite) => favourite.mediaId === seed.mediaId));
    return [...favourites, ...disliked];
  });
  const withoutFavourites = group
    .filter((_, index) => !seedsOf[index]?.some((seed) => seed.rating >= LIKED_FROM))
    .map((userId) => people.find((person) => person.userId === userId)?.username)
    .filter((username) => username != null);
  const sources = new Map(
    seedsOf
      .flat()
      .map((seed) => [
        seed.mediaId,
        { id: seed.mediaId, type: seed.type, providerId: seed.providerId },
      ]),
  );
  const complete = await ensureSimilarAll(db, [...sources.values()]);
  const listed = await readSimilar(db, [...sources.keys()]);

  // Anything any of them already has, in any status, is either over or listed above.
  const taken = new Set(entries.map(keyOf));
  const candidates = listed
    .filter((title) => !taken.has(keyOf(title)) && wantedType(title.type))
    .map(({ seedId, position, ...title }) => ({ seedId, position, title }));
  const scoredFor = seedsOf.map((seeds) =>
    scoreSimilar(seeds, candidates, (seed) => seed.rating, keyOf),
  );
  const bestFor = scoredFor.map((scored) =>
    Math.max(0, ...[...scored.values()].map((entry) => entry.score)),
  );

  const keys = new Set(scoredFor.flatMap((scored) => [...scored.keys()]));
  const suggested = [...keys]
    .map((key) => {
      const each = scoredFor.map((scored) => scored.get(key));
      const title = each.find(Boolean)?.title;
      if (!title) return null;
      const fits = each.map((entry, index) =>
        entry ? Math.max(-1, Math.min(1, entry.score / (bestFor[index] || 1))) : 0,
      );
      // The liked titles behind it, the strongest first, whoever liked them.
      const because = each
        .flatMap((entry, index) =>
          (entry?.vouches ?? []).map(({ seed, weight }) => ({
            seed,
            strength: weight / (bestFor[index] || 1),
          })),
        )
        .sort((a, b) => b.strength - a.strength)
        .filter(
          ({ seed }, index, all) =>
            all.findIndex((other) => other.seed.mediaId === seed.mediaId) === index,
        )
        .slice(0, REASONS_SHOWN)
        .map(({ seed }) => ({ title: seed.title, username: seed.username, rating: seed.rating }));
      const score = groupScore(fits, leaningsFor(title.type));
      return score > 0 ? { title, because, score } : null;
    })
    .filter((entry) => entry !== null)
    .sort((a, b) => b.score - a.score || keyOf(a.title).localeCompare(keyOf(b.title)))
    .slice(0, MAX_SUGGESTED)
    .map(({ title, because }) => ({
      ...title,
      /** The liked titles this is like, strongest first: who liked each, and their rating. */
      because,
    }));

  return { wanted, suggested, withoutFavourites, incomplete: !complete };
}
