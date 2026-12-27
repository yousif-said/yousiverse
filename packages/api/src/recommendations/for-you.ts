import type { Database } from "@yousiverse/db";
import {
  books,
  hiddenRecommendationSeeds,
  hiddenSuggestions,
  libraryEntries,
  type MediaType,
  media,
  mediaTypes,
  ratings,
} from "@yousiverse/db/schema";
import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, lt, ne, or, sql } from "drizzle-orm";
import { type Genre, genresAmong, genresOf } from "../genres";
import { titleSummary, withPages } from "../titles";
import { countsInAverage } from "../visibility";
import { type Era, inEra } from "../words";
import { findCrossPicks } from "./cross";
import {
  DISLIKED_BELOW,
  dealByMedium,
  LIKED_FROM,
  onePerAuthor,
  scoreSimilar,
  topPicks,
} from "./score";
import { ensureSimilarAll, readSimilar } from "./similar";

const MAX_LIKED_TITLES = 12;
const MAX_DISLIKED_TITLES = 2;
export const TITLES_PER_ROW = 6;
export const TOP_PICKS = 10;

export const keyOf = (title: { type: string; providerId: string | null }) =>
  `${title.type}:${title.providerId}`;

export type Narrowing = { types: MediaType[]; genre?: Genre; era?: Era };

/** What a person is never suggested: titles in their library, rated, or hidden. */
export async function takenBy(
  db: Database,
  userId: string,
  { exceptWanted = false } = {},
): Promise<Set<string>> {
  const [known, hidden] = await Promise.all([
    db
      .select({ type: media.type, providerId: media.providerId })
      .from(media)
      .where(
        or(
          inArray(
            media.id,
            db
              .select({ mediaId: libraryEntries.mediaId })
              .from(libraryEntries)
              .where(
                and(
                  eq(libraryEntries.userId, userId),
                  exceptWanted ? ne(libraryEntries.status, "want") : undefined,
                ),
              ),
          ),
          inArray(
            media.id,
            db.select({ mediaId: ratings.mediaId }).from(ratings).where(eq(ratings.userId, userId)),
          ),
        ),
      ),
    hiddenBy(db, userId),
  ]);
  return new Set([...known.map(keyOf), ...hidden]);
}

export async function hiddenBy(db: Database, userId: string): Promise<Set<string>> {
  const hidden = await db
    .select({ type: hiddenSuggestions.type, providerId: hiddenSuggestions.providerId })
    .from(hiddenSuggestions)
    .where(eq(hiddenSuggestions.userId, userId));
  return new Set(hidden.map(keyOf));
}

export async function withAverages<Title extends { type: MediaType; providerId: string }>(
  db: Database,
  titles: Title[],
): Promise<(Title & { average: number | null })[]> {
  const rated =
    titles.length === 0
      ? []
      : await db
          .select({
            type: media.type,
            providerId: media.providerId,
            average: sql<number>`avg(${ratings.value})::float`,
          })
          .from(ratings)
          .innerJoin(media, eq(media.id, ratings.mediaId))
          .where(
            and(
              isNull(ratings.episodeId),
              inArray(
                media.providerId,
                titles.map((title) => title.providerId),
              ),
              countsInAverage(ratings),
            ),
          )
          .groupBy(media.type, media.providerId);
  const averageOf = new Map(rated.map((title) => [keyOf(title), title.average]));
  return titles.map((title) => ({ ...title, average: averageOf.get(keyOf(title)) ?? null }));
}

/** Everything For you can suggest one person, in order. Its pages show parts of it. */
export async function suggestionsFor(
  db: Database,
  userId: string,
  { types, genre, era }: Narrowing,
) {
  const felt = withPages(
    await db
      .select({ ...titleSummary, rating: ratings.value })
      .from(ratings)
      .innerJoin(media, eq(media.id, ratings.mediaId))
      .where(
        and(
          eq(ratings.userId, userId),
          isNull(ratings.episodeId),
          or(gte(ratings.value, LIKED_FROM), lt(ratings.value, DISLIKED_BELOW)),
          isNotNull(media.providerId),
        ),
      )
      .orderBy(desc(ratings.value), desc(ratings.updatedAt), asc(media.id)),
  );
  const loved = felt.filter((title) => title.rating >= LIKED_FROM);
  const liked = dealByMedium(loved, (title) => title.type, MAX_LIKED_TITLES).sort(
    (a, b) => b.rating - a.rating,
  );
  if (liked.length === 0) return null;
  const disliked = felt
    .filter((title) => title.rating < DISLIKED_BELOW)
    .slice(-MAX_DISLIKED_TITLES);
  const seeds = [...liked, ...disliked];

  const complete = await ensureSimilarAll(
    db,
    seeds.map((seed) => ({ id: seed.mediaId, type: seed.type, providerId: seed.providerId })),
  );

  const seedIds = seeds.map((seed) => seed.mediaId);
  const [listed, taken, written, hiddenSeeds] = await Promise.all([
    readSimilar(db, seedIds),
    takenBy(db, userId),
    db
      .select({ mediaId: books.mediaId, authors: books.authors })
      .from(books)
      .where(inArray(books.mediaId, seedIds)),
    db
      .select({ mediaId: hiddenRecommendationSeeds.mediaId })
      .from(hiddenRecommendationSeeds)
      .where(eq(hiddenRecommendationSeeds.userId, userId)),
  ]);

  const hiddenSeedIds = new Set(hiddenSeeds.map((row) => row.mediaId));
  const authorOf = new Map(written.map((book) => [book.mediaId, book.authors[0] ?? null]));
  const open = listed.filter((title) => !taken.has(keyOf(title)));
  const fits = (title: { genres: string[]; releaseYear: number | null }) =>
    (!genre || genresOf(title.genres).includes(genre)) && inEra(title.releaseYear, era);
  const scored = scoreSimilar(
    [...onePerAuthor(liked, authorOf), ...disliked],
    open
      .filter((title) => (types.length === 0 || types.includes(title.type)) && fits(title))
      .map(({ seedId, position, genres: _genres, ...title }) => ({ seedId, position, title })),
    (seed) => seed.rating,
    keyOf,
  );
  const ranked = [...scored.values()]
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || keyOf(a.title).localeCompare(keyOf(b.title)));

  // Past the top picks, "See all" goes on with everything else, still taking turns between media.
  const leading = liked.length > 1 ? topPicks(ranked, TOP_PICKS) : [];
  const picked = new Set(leading.map((entry) => keyOf(entry.title)));
  const others = ranked.filter((entry) => !picked.has(keyOf(entry.title)));
  const picks =
    leading.length === 0
      ? []
      : [...leading, ...dealByMedium(others, (entry) => entry.title.type, others.length)].map(
          ({ title, vouches }) => ({ ...title, because: vouches.map(({ seed }) => seed.title) }),
        );

  const rows = liked.flatMap((seed) => {
    if (hiddenSeedIds.has(seed.mediaId)) return [];
    const titles = others
      .filter((entry) => entry.vouches[0]?.seed.mediaId === seed.mediaId)
      .map((entry) => entry.title);
    const author = authorOf.get(seed.mediaId) ?? null;
    return titles.length > 0 ? { seed: { ...seed, author }, titles } : [];
  });

  const across = (limit: number) =>
    findCrossPicks(
      db,
      loved.filter((seed) => !hiddenSeedIds.has(seed.mediaId)),
      {
        limit,
        exclude: taken,
        types,
        fits: genre || era ? fits : undefined,
        tasteSeeds: liked.filter((seed) => !hiddenSeedIds.has(seed.mediaId)),
      },
    );

  return {
    picks,
    topPicks: leading.length,
    rows,
    across,
    genres: genresAmong(open),
    types: mediaTypes.filter((type) => open.some((title) => title.type === type)),
    complete,
  };
}
