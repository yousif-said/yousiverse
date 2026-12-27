import type { Database } from "@yousiverse/db";
import {
  books,
  follows,
  hiddenSuggestions,
  libraryEntries,
  type MediaType,
  media,
  profiles,
  ratings,
} from "@yousiverse/db/schema";
import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, lt, or } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { type Genre, genresAmong, genresOf } from "../genres";
import { shownName, shownPicture } from "../people";
import { titleSummary, withPages } from "../titles";
import { notBlocked, visibleToOthers } from "../visibility";
import { type Era, inEra } from "../words";
import {
  DISLIKED_BELOW,
  dealByMedium,
  groupScore,
  LIKED_FROM,
  mediumLeanings,
  onePerAuthor,
  scoreSimilar,
} from "./score";
import { ensureSimilarAll, readSimilar } from "./similar";

export const MAX_GROUP = 6;
const SHOWN_AT_FIRST = 12;
const PAGE_SIZE = 24;
const MAX_SEEDS = 16;
const MIN_SEEDS_EACH = 2;
const DISLIKED_EACH = 2;
const REASONS_SHOWN = 2;

const keyOf = (title: { type: string; providerId: string | null }) =>
  `${title.type}:${title.providerId}`;

export async function friendsOf(db: Database, userId: string) {
  const back = alias(follows, "back");
  return db
    .select({
      userId: profiles.userId,
      username: profiles.username,
      name: shownName,
      picture: shownPicture,
    })
    .from(follows)
    .innerJoin(back, and(eq(back.followerId, follows.followedId), eq(back.followedId, userId)))
    .innerJoin(profiles, eq(profiles.userId, follows.followedId))
    .where(and(eq(follows.followerId, userId), notBlocked(userId, follows.followedId)))
    .orderBy(asc(profiles.username));
}

export async function titlesForUs(
  db: Database,
  viewerId: string,
  otherIds: string[],
  {
    types = [],
    withMe = true,
    genre,
    seen = false,
    era,
    all,
    page = 1,
  }: {
    types?: MediaType[];
    withMe?: boolean;
    genre?: Genre;
    seen?: boolean;
    era?: Era;
    all?: "suggested" | "wanted";
    page?: number;
  } = {},
) {
  // One of the two parts in full, a page at a time, or the start of both.
  const partOf = <Item>(part: "suggested" | "wanted", items: Item[]) => {
    if (all && all !== part) return { shown: [], more: false };
    const [from, to] = all ? [(page - 1) * PAGE_SIZE, page * PAGE_SIZE] : [0, SHOWN_AT_FIRST];
    return { shown: items.slice(from, to), more: items.length > to };
  };
  const group = withMe ? [viewerId, ...otherIds] : otherIds;
  const mayRead = or(
    eq(libraryEntries.userId, viewerId),
    visibleToOthers(viewerId, libraryEntries.userId, libraryEntries.visibility),
  );
  const ofTypes = types.length > 0 ? inArray(media.type, types) : undefined;
  const [people, entries, liked, hidden] = await Promise.all([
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
        title: media.title,
        genres: media.genres,
        releaseYear: media.releaseYear,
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
    db
      .select({ type: hiddenSuggestions.type, providerId: hiddenSuggestions.providerId })
      .from(hiddenSuggestions)
      .where(eq(hiddenSuggestions.userId, viewerId)),
  ]);

  const leaningsOf = group.map((userId) => {
    const counts: Partial<Record<MediaType, number>> = {};
    for (const entry of entries) {
      if (entry.userId === userId) counts[entry.type] = (counts[entry.type] ?? 0) + 1;
    }
    return mediumLeanings(counts);
  });
  const leaningsFor = (type: MediaType) => leaningsOf.map((leaning) => leaning(type));
  const wantedType = (type: MediaType) => types.length === 0 || types.includes(type);
  const ofGenre = (title: { genres: string[]; releaseYear: number | null }) =>
    (genre === undefined || genresOf(title.genres).includes(genre)) &&
    inEra(title.releaseYear, era);

  const standings = new Map<
    string,
    {
      wantedBy: string[];
      finishedBy: string[];
      droppedBy: string[];
      keen: number;
      name: string;
      genres: string[];
      releaseYear: number | null;
    }
  >();
  for (const {
    mediaId,
    providerId,
    type,
    title,
    status,
    username,
    genres,
    releaseYear,
  } of entries) {
    if (!providerId || !wantedType(type)) continue;
    const standing = standings.get(mediaId) ?? {
      wantedBy: [],
      finishedBy: [],
      droppedBy: [],
      keen: Math.min(...leaningsFor(type)),
      name: title,
      genres,
      releaseYear,
    };
    if (status === "want") standing.wantedBy.push(username);
    if (status === "finished") standing.finishedBy.push(username);
    if (status === "dropped") standing.droppedBy.push(username);
    standings.set(mediaId, standing);
  }
  const allWanted = [...standings].filter(([, { wantedBy }]) => wantedBy.length > 0);
  const mostWanted = allWanted
    .filter(([, standing]) => ofGenre(standing))
    .sort(
      ([, a], [, b]) =>
        b.wantedBy.length - a.wantedBy.length || b.keen - a.keen || a.name.localeCompare(b.name),
    );
  const isOver = ([, { finishedBy, droppedBy }]: (typeof mostWanted)[number]) =>
    (seen ? 0 : finishedBy.length) + droppedBy.length > 0;
  const wantedPart = partOf("wanted", [
    ...mostWanted.filter((entry) => !isOver(entry)),
    ...mostWanted.filter((entry) => isOver(entry) && entry[1].wantedBy.length > 1),
  ]);
  const open = wantedPart.shown.filter((entry) => !isOver(entry));
  const past = wantedPart.shown.filter(isOver);
  const shown = [...open, ...past].map(([mediaId]) => mediaId);
  const found = new Map(
    shown.length === 0
      ? []
      : withPages(await db.select(titleSummary).from(media).where(inArray(media.id, shown))).map(
          (title) => [title.mediaId, title],
        ),
  );
  const withTitles = (from: typeof mostWanted) =>
    from.flatMap(([mediaId, { wantedBy, finishedBy, droppedBy }]) => {
      const title = found.get(mediaId);
      if (!title) return [];
      const everyone = wantedBy.length === group.length;
      return { ...title, wantedBy: wantedBy.sort(), finishedBy, droppedBy, everyone };
    });
  const wanted = withTitles(open);
  const behind = withTitles(past);

  const perPerson = Math.max(MIN_SEEDS_EACH, Math.floor(MAX_SEEDS / group.length));
  const seedsOf = group.map((userId) => {
    const theirs = withPages(liked.filter((like) => like.userId === userId));
    const favourites = dealByMedium(
      theirs.filter((seed) => seed.rating >= LIKED_FROM),
      (seed) => seed.type,
      perPerson,
    );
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
  const [listed, written] = await Promise.all([
    readSimilar(db, [...sources.keys()]),
    db
      .select({ mediaId: books.mediaId, authors: books.authors })
      .from(books)
      .where(inArray(books.mediaId, [...sources.keys()])),
  ]);
  const authorOf = new Map(written.map((book) => [book.mediaId, book.authors[0] ?? null]));

  const finishedBy = new Map<string, string[]>();
  for (const entry of entries) {
    if (entry.status !== "finished") continue;
    finishedBy.set(keyOf(entry), [...(finishedBy.get(keyOf(entry)) ?? []), entry.username]);
  }
  const seenByAll = (key: string) => (finishedBy.get(key)?.length ?? 0) === group.length;
  const taken = new Set([
    ...entries
      .filter((entry) => !(seen && entry.status === "finished" && !seenByAll(keyOf(entry))))
      .map(keyOf),
    ...hidden.map(keyOf),
  ]);
  const unseen = listed.filter((title) => !taken.has(keyOf(title)) && wantedType(title.type));
  const candidates = unseen
    .filter(ofGenre)
    .map(({ seedId, position, ...title }) => ({ seedId, position, title }));
  const scoredFor = seedsOf.map((seeds) =>
    scoreSimilar(
      [
        ...onePerAuthor(
          seeds.filter((seed) => seed.rating >= LIKED_FROM),
          authorOf,
        ),
        ...seeds.filter((seed) => seed.rating < DISLIKED_BELOW),
      ],
      candidates,
      (seed) => seed.rating,
      keyOf,
    ),
  );
  const bestFor = scoredFor.map((scored) =>
    Math.max(0, ...[...scored.values()].map((entry) => entry.score)),
  );

  const keys = new Set(scoredFor.flatMap((scored) => [...scored.keys()]));
  const ranked = [...keys]
    .map((key) => {
      const each = scoredFor.map((scored) => scored.get(key));
      const title = each.find(Boolean)?.title;
      if (!title) return null;
      const fits = each.map((entry, index) =>
        entry ? Math.max(-1, Math.min(1, entry.score / (bestFor[index] || 1))) : 0,
      );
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
    .sort((a, b) => b.score - a.score || keyOf(a.title).localeCompare(keyOf(b.title)));
  const suggestedPart = partOf("suggested", ranked);
  const suggested = suggestedPart.shown.map(
    ({ title: { genres: _genres, ...title }, because }) => ({
      ...title,
      because,
      finishedBy: (finishedBy.get(keyOf(title)) ?? []).sort(),
    }),
  );

  return {
    wanted,
    behind,
    moreWanted: wantedPart.more,
    suggested,
    moreSuggested: suggestedPart.more,
    genres: genresAmong([...allWanted.map(([, standing]) => standing), ...unseen]),
    withoutFavourites,
    incomplete: !complete,
  };
}
