import type { Database } from "@yousiverse/db";
import {
  creators,
  discoverTitles,
  type MediaType,
  media,
  mediaCredits,
  mediaLinks,
  mediaTypes,
} from "@yousiverse/db/schema";
import { and, asc, desc, eq, inArray, or, sql } from "drizzle-orm";
import { shelfKey, shelvesOf } from "../discover/shelves";
import { genresOf } from "../genres";
import { hasPage, titleSummary, withPages } from "../titles";

export type CrossSeed = {
  mediaId: string;
  type: MediaType;
  providerId: string;
  title: string;
  releaseYear: number | null;
  posterUrl: string | null;
  backdropUrl: string | null;
  artHue: number | null;
  artSaturation: number | null;
  posterAspect: number | null;
  rating?: number;
};

export type CrossPick = {
  type: MediaType;
  providerId: string;
  title: string;
  releaseDate: string | null;
  releaseYear: number | null;
  posterUrl: string | null;
  backdropUrl: string | null;
  artHue: number | null;
  artSaturation: number | null;
  posterAspect: number | null;
  because: string;
  becauseType: MediaType;
  source: CrossSeed;
  creatorName: string | null;
  matchKind: "universe" | "creator" | "taste";
  sharedGenres: string[];
};

const POOL_SHELVES = (["acclaimed", "trending"] as const).flatMap((kind) =>
  shelvesOf(kind, mediaTypes).map(shelfKey),
);
const isAcclaimed = (shelf: string) => shelf.startsWith("acclaimed:");

const keyOf = (title: { type: string; providerId: string | null }) =>
  `${title.type}:${title.providerId}`;

const GENERIC_GENRES = new Set(["Drama", "Action", "Adventure", "Comedy"]);
const DISTINCTIVE_GENRES = new Set([
  "Science fiction",
  "Fantasy",
  "Horror",
  "Mystery",
  "Thriller",
  "Crime",
  "Animation",
  "History",
  "War",
  "Documentary",
  "Romance",
  "Western",
]);
const genreWeight = (genre: string) =>
  DISTINCTIVE_GENRES.has(genre) ? 3 : GENERIC_GENRES.has(genre) ? 1 : 2;

const pickSeed = (seed: CrossSeed): CrossSeed => ({
  mediaId: seed.mediaId,
  type: seed.type,
  providerId: seed.providerId,
  title: seed.title,
  releaseYear: seed.releaseYear,
  posterUrl: seed.posterUrl,
  backdropUrl: seed.backdropUrl,
  artHue: seed.artHue,
  artSaturation: seed.artSaturation,
  posterAspect: seed.posterAspect,
  ...(seed.rating !== undefined ? { rating: seed.rating } : {}),
});

type FindCrossOptions = {
  limit: number;
  excludeKeys: Set<string>;
  filter?: (candidate: {
    type: MediaType;
    genres: string[];
    releaseYear: number | null;
  }) => boolean;
  minTasteWeight?: number;
  tasteSeeds?: CrossSeed[];
  hiddenSeedIds?: Set<string>;
  includeCatalogPool?: boolean;
};

export async function findCrossPicks(
  db: Database,
  seeds: CrossSeed[],
  opts: FindCrossOptions,
): Promise<CrossPick[]> {
  if (seeds.length === 0 || opts.limit <= 0) return [];
  const {
    limit,
    excludeKeys,
    filter = () => true,
    minTasteWeight = 4,
    tasteSeeds = seeds,
    hiddenSeedIds = new Set<string>(),
    includeCatalogPool = false,
  } = opts;

  const seedById = new Map(seeds.map((seed) => [seed.mediaId, pickSeed(seed)]));
  const seedIds = [...seedById.keys()];
  const tasteSeedList = tasteSeeds.map(pickSeed).filter((seed) => !hiddenSeedIds.has(seed.mediaId));
  const tasteSeedIds = tasteSeedList.map((seed) => seed.mediaId);

  const [links, creatorRows, seedGenreRows, discoverPool, catalogPool] = await Promise.all([
    db
      .select({ from: mediaLinks.fromMediaId, to: mediaLinks.toMediaId })
      .from(mediaLinks)
      .where(or(inArray(mediaLinks.fromMediaId, seedIds), inArray(mediaLinks.toMediaId, seedIds))),
    db
      .select({
        seedMediaId: mediaCredits.mediaId,
        creatorId: mediaCredits.creatorId,
        creatorName: creators.name,
      })
      .from(mediaCredits)
      .innerJoin(creators, eq(creators.id, mediaCredits.creatorId))
      .where(inArray(mediaCredits.mediaId, seedIds)),
    tasteSeedIds.length === 0
      ? []
      : db
          .select({ id: media.id, genres: media.genres })
          .from(media)
          .where(inArray(media.id, tasteSeedIds)),
    db
      .selectDistinctOn([discoverTitles.type, discoverTitles.providerId], {
        type: discoverTitles.type,
        providerId: discoverTitles.providerId,
        title: discoverTitles.title,
        releaseDate: discoverTitles.releaseDate,
        releaseYear: discoverTitles.releaseYear,
        posterUrl: discoverTitles.posterUrl,
        backdropUrl: discoverTitles.backdropUrl,
        genres: discoverTitles.genres,
        shelf: discoverTitles.shelf,
      })
      .from(discoverTitles)
      .where(inArray(discoverTitles.shelf, POOL_SHELVES))
      .orderBy(discoverTitles.type, discoverTitles.providerId, asc(discoverTitles.shelf)),
    includeCatalogPool
      ? db
          .select({
            type: media.type,
            providerId: media.providerId,
            title: media.title,
            releaseDate: media.releaseDate,
            releaseYear: media.releaseYear,
            posterUrl: media.posterUrl,
            backdropUrl: media.backdropUrl,
            artHue: media.artHue,
            artSaturation: media.artSaturation,
            posterAspect: media.posterAspect,
            genres: media.genres,
          })
          .from(media)
          .where(and(hasPage, sql`array_length(${media.genres}, 1) > 0`))
          .orderBy(desc(media.createdAt), asc(media.title))
          .limit(200)
      : Promise.resolve([]),
  ]);

  const reasonOf = new Map<string, CrossSeed>();
  for (const { from, to } of links) {
    const [seed, other] = seedById.has(from) ? [seedById.get(from), to] : [seedById.get(to), from];
    if (seed && !seedById.has(other) && !reasonOf.has(other)) reasonOf.set(other, seed);
  }
  const across =
    reasonOf.size === 0
      ? []
      : withPages(
          await db
            .select({ ...titleSummary, genres: media.genres })
            .from(media)
            .where(and(inArray(media.id, [...reasonOf.keys()]), hasPage))
            .orderBy(asc(media.title)),
        );
  const universeLinked: CrossPick[] = across
    .flatMap(({ genres, ...title }) => {
      const seed = reasonOf.get(title.mediaId);
      const wanted = seed && seed.type !== title.type && !excludeKeys.has(keyOf(title));
      return wanted && filter({ type: title.type, genres, releaseYear: title.releaseYear })
        ? {
            type: title.type,
            providerId: title.providerId,
            title: title.title,
            releaseDate: title.releaseDate,
            releaseYear: title.releaseYear,
            posterUrl: title.posterUrl,
            backdropUrl: title.backdropUrl,
            artHue: title.artHue,
            artSaturation: title.artSaturation,
            posterAspect: title.posterAspect,
            because: seed.title,
            becauseType: seed.type,
            source: seed,
            creatorName: null,
            matchKind: "universe" as const,
            sharedGenres: [],
            seedRating: seed.rating ?? 0,
          }
        : [];
    })
    .sort((a, b) => b.seedRating - a.seedRating || a.title.localeCompare(b.title))
    .slice(0, limit)
    .map(({ seedRating: _rating, ...item }) => item);

  const usedKeys = new Set(universeLinked.map(keyOf));
  const creatorLinked: CrossPick[] = [];
  if (creatorRows.length > 0 && universeLinked.length < limit) {
    const seedByCreator = new Map<string, { seed: CrossSeed; creatorName: string }>();
    for (const row of creatorRows) {
      const seed = seedById.get(row.seedMediaId);
      if (!seed || hiddenSeedIds.has(seed.mediaId)) continue;
      const prev = seedByCreator.get(row.creatorId);
      if (!prev || (seed.rating ?? 0) > (prev.seed.rating ?? 0)) {
        seedByCreator.set(row.creatorId, { seed, creatorName: row.creatorName });
      }
    }
    const creatorIds = [...seedByCreator.keys()];
    if (creatorIds.length > 0) {
      const otherWorks = withPages(
        await db
          .select({
            creatorId: mediaCredits.creatorId,
            ...titleSummary,
            genres: media.genres,
          })
          .from(mediaCredits)
          .innerJoin(media, eq(media.id, mediaCredits.mediaId))
          .where(and(inArray(mediaCredits.creatorId, creatorIds), hasPage))
          .orderBy(desc(media.releaseYear), asc(media.title))
          .limit(60),
      );
      for (const work of otherWorks) {
        const match = seedByCreator.get(work.creatorId);
        if (!match) continue;
        const { seed, creatorName } = match;
        const key = keyOf(work);
        if (seed.type === work.type || excludeKeys.has(key) || usedKeys.has(key)) continue;
        if (!filter({ type: work.type, genres: work.genres, releaseYear: work.releaseYear }))
          continue;
        usedKeys.add(key);
        creatorLinked.push({
          type: work.type,
          providerId: work.providerId,
          title: work.title,
          releaseDate: work.releaseDate,
          releaseYear: work.releaseYear,
          posterUrl: work.posterUrl,
          backdropUrl: work.backdropUrl,
          artHue: work.artHue,
          artSaturation: work.artSaturation,
          posterAspect: work.posterAspect,
          because: seed.title,
          becauseType: seed.type,
          source: seed,
          creatorName,
          matchKind: "creator",
          sharedGenres: [],
        });
        if (universeLinked.length + creatorLinked.length >= limit) break;
      }
    }
  }

  const poolByKey = new Map<
    string,
    {
      type: MediaType;
      providerId: string;
      title: string;
      releaseDate: string | null;
      releaseYear: number | null;
      posterUrl: string | null;
      backdropUrl: string | null;
      artHue: number | null;
      artSaturation: number | null;
      posterAspect: number | null;
      genres: string[];
      acclaimed: boolean;
    }
  >();
  for (const row of discoverPool) {
    poolByKey.set(keyOf(row), {
      type: row.type,
      providerId: row.providerId,
      title: row.title,
      releaseDate: row.releaseDate,
      releaseYear: row.releaseYear,
      posterUrl: row.posterUrl,
      backdropUrl: row.backdropUrl,
      artHue: null,
      artSaturation: null,
      posterAspect: null,
      genres: row.genres,
      acclaimed: isAcclaimed(row.shelf),
    });
  }
  for (const row of withPages(catalogPool)) {
    const key = keyOf(row);
    const existing = poolByKey.get(key);
    if (existing) {
      existing.artHue = row.artHue;
      existing.artSaturation = row.artSaturation;
      existing.posterAspect = row.posterAspect;
      if (existing.genres.length === 0) existing.genres = row.genres;
    } else {
      poolByKey.set(key, {
        type: row.type,
        providerId: row.providerId,
        title: row.title,
        releaseDate: row.releaseDate,
        releaseYear: row.releaseYear,
        posterUrl: row.posterUrl,
        backdropUrl: row.backdropUrl,
        artHue: row.artHue,
        artSaturation: row.artSaturation,
        posterAspect: row.posterAspect,
        genres: row.genres,
        acclaimed: false,
      });
    }
  }

  const genresBySeed = new Map(seedGenreRows.map((row) => [row.id, genresOf(row.genres)]));
  const tasteCandidates: (CrossPick & { score: number })[] = [];
  for (const candidate of poolByKey.values()) {
    const key = keyOf(candidate);
    if (excludeKeys.has(key) || usedKeys.has(key)) continue;
    if (!filter(candidate)) continue;
    const candGenres = new Set(genresOf(candidate.genres));
    if (candGenres.size === 0) continue;
    let bestSeed: CrossSeed | null = null;
    let bestShared: string[] = [];
    let bestWeight = 0;
    for (const seed of tasteSeedList) {
      if (seed.type === candidate.type) continue;
      const sg = genresBySeed.get(seed.mediaId) ?? [];
      const shared = sg.filter((g) => candGenres.has(g));
      const weight = shared.reduce((sum, g) => sum + genreWeight(g), 0);
      if (weight > bestWeight || (weight === bestWeight && shared.length > bestShared.length)) {
        bestWeight = weight;
        bestShared = shared.sort((a, b) => genreWeight(b) - genreWeight(a));
        bestSeed = seed;
      }
    }
    if (bestSeed && bestWeight >= minTasteWeight) {
      tasteCandidates.push({
        type: candidate.type,
        providerId: candidate.providerId,
        title: candidate.title,
        releaseDate: candidate.releaseDate,
        releaseYear: candidate.releaseYear,
        posterUrl: candidate.posterUrl,
        backdropUrl: candidate.backdropUrl,
        artHue: candidate.artHue,
        artSaturation: candidate.artSaturation,
        posterAspect: candidate.posterAspect,
        because: bestSeed.title,
        becauseType: bestSeed.type,
        source: bestSeed,
        creatorName: null,
        matchKind: "taste",
        sharedGenres: bestShared.slice(0, 2),
        score: bestWeight * 10 + (bestSeed.rating ?? 8) + (candidate.acclaimed ? 5 : 0),
      });
    }
  }

  tasteCandidates.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
  const byTargetType = new Map<string, typeof tasteCandidates>();
  for (const item of tasteCandidates) {
    const bucket = byTargetType.get(item.type) ?? [];
    bucket.push(item);
    byTargetType.set(item.type, bucket);
  }
  const tasteLinked: CrossPick[] = [];
  const need = Math.max(0, limit - universeLinked.length - creatorLinked.length);
  let round = 0;
  while (tasteLinked.length < need) {
    let added = false;
    for (const medium of mediaTypes) {
      const item = byTargetType.get(medium)?.[round];
      if (!item) continue;
      const { score: _score, ...clean } = item;
      tasteLinked.push(clean);
      added = true;
      if (tasteLinked.length >= need) break;
    }
    if (!added) break;
    round++;
  }

  return [...universeLinked, ...creatorLinked, ...tasteLinked];
}
