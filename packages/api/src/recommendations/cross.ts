import type { Database } from "@yousiverse/db";
import {
  type CreditJob,
  creatorCredits,
  creators,
  discoverTitles,
  type MediaType,
  media,
  mediaCredits,
  mediaLinks,
  ratings,
} from "@yousiverse/db/schema";
import { and, desc, eq, inArray, isNull, like, or, sql } from "drizzle-orm";
import { isUnreleased } from "../calendar/dates";
import { type Genre, genresOf } from "../genres";
import { hasPage, titleSummary, withPages } from "../titles";
import { countsInAverage } from "../visibility";
import type { CrossReason } from "../words";

type Pictured = {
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
};

export type CrossSeed = Pictured & { mediaId: string; rating?: number };

/** A title of another medium, the title it comes from (`source`), and why the two belong together. */
export type CrossPick = Pictured & CrossReason & { source: CrossSeed };

type Candidate = CrossPick & { score: number; group: string };

const NO_ART = { artHue: null, artSaturation: null, posterAspect: null };

const keyOf = (title: { type: string; providerId: string | null }) =>
  `${title.type}:${title.providerId}`;

const pictureOf = (title: Pictured): Pictured => ({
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
});

const seedOf = (seed: CrossSeed): CrossSeed => ({
  ...pictureOf(seed),
  mediaId: seed.mediaId,
  ...(seed.rating !== undefined ? { rating: seed.rating } : {}),
});

const GOOD_RATING = 32;
const liking = (seed: CrossSeed) => (seed.rating ?? GOOD_RATING) / 40;

const UNIVERSE_SCORE = 100;
const CREATOR_SCORE = 60;
const TASTE_SCORE = 50;

const MAX_LINK_STEPS = 3;

/** Titles of another medium reached from a seed through verified links, a few steps at most. */
async function inTheSameUniverse(db: Database, seeds: CrossSeed[]): Promise<Candidate[]> {
  const neighbors = new Map<string, Set<string>>();
  const asked = new Set<string>();
  let frontier = seeds.map((seed) => seed.mediaId);
  for (let step = 0; step < MAX_LINK_STEPS && frontier.length > 0; step++) {
    const links = await db
      .select({ from: mediaLinks.fromMediaId, to: mediaLinks.toMediaId })
      .from(mediaLinks)
      .where(
        or(inArray(mediaLinks.fromMediaId, frontier), inArray(mediaLinks.toMediaId, frontier)),
      );
    for (const id of frontier) asked.add(id);
    for (const { from, to } of links) {
      neighbors.set(from, (neighbors.get(from) ?? new Set()).add(to));
      neighbors.set(to, (neighbors.get(to) ?? new Set()).add(from));
    }
    frontier = [...neighbors.keys()].filter((id) => !asked.has(id));
  }
  if (neighbors.size === 0) return [];

  const reached = withPages(
    await db
      .select(titleSummary)
      .from(media)
      .where(and(inArray(media.id, [...neighbors.keys()]), hasPage)),
  );
  const titleOf = new Map(reached.map((title) => [title.mediaId, title]));
  const best = new Map<string, Candidate>();
  for (const seed of seeds) {
    const seen = new Set([seed.mediaId]);
    let edge = [seed.mediaId];
    for (let step = 1; step <= MAX_LINK_STEPS; step++) {
      edge = edge.flatMap((id) => [...(neighbors.get(id) ?? [])]).filter((id) => !seen.has(id));
      for (const id of edge) seen.add(id);
      for (const id of edge) {
        const title = titleOf.get(id);
        if (!title || title.type === seed.type) continue;
        const score = UNIVERSE_SCORE - 10 * (step - 1) + 5 * liking(seed);
        if (score <= (best.get(id)?.score ?? 0)) continue;
        best.set(id, {
          ...pictureOf(title),
          source: seed,
          matchKind: "universe",
          creatorName: null,
          sharedGenres: [],
          score,
          group: "",
        });
      }
    }
  }
  // One group per Youniverse, so a long series is not the only thing suggested.
  const groupOf = new Map<string, string>();
  for (const start of neighbors.keys()) {
    if (groupOf.has(start)) continue;
    const members = [start];
    groupOf.set(start, start);
    for (const id of members) {
      for (const next of neighbors.get(id) ?? []) {
        if (groupOf.has(next)) continue;
        groupOf.set(next, start);
        members.push(next);
      }
    }
  }
  return [...best].map(([id, pick]) => ({ ...pick, group: `universe:${groupOf.get(id)}` }));
}

const LEADING_JOBS: CreditJob[] = ["director", "writer", "creator", "author"];
/** A show is its creator's: a director or writer of one is often there for an episode. */
const SHOW_ROLES = ["Creator"];
const LEADING_ROLES = ["Director", "Writer", "Screenplay", "Creator", "Author", "Story", "Novel"];
const MAX_WORKS = 400;

/**
 * What the seeds' own makers made in another medium. An author is the same person as the
 * screenwriter of the same full name: the two providers keep them apart, and names are all they share.
 */
async function fromTheSameCreator(
  db: Database,
  seeds: CrossSeed[],
  pool: Pooled[],
): Promise<Candidate[]> {
  const makers = await db
    .select({ seedId: mediaCredits.mediaId, name: creators.name })
    .from(mediaCredits)
    .innerJoin(creators, eq(creators.id, mediaCredits.creatorId))
    .where(
      and(
        inArray(
          mediaCredits.mediaId,
          seeds.map((seed) => seed.mediaId),
        ),
        inArray(mediaCredits.job, LEADING_JOBS),
      ),
    );
  const seedById = new Map(seeds.map((seed) => [seed.mediaId, seed]));
  const seedsBy = new Map<string, CrossSeed[]>();
  for (const { seedId, name } of makers) {
    const seed = seedById.get(seedId);
    if (seed) seedsBy.set(name, [...(seedsBy.get(name) ?? []), seed]);
  }
  if (seedsBy.size === 0) return [];

  const people = await db
    .select({ id: creators.id, name: creators.name })
    .from(creators)
    .where(inArray(creators.name, [...seedsBy.keys()]));
  const nameOf = new Map(people.map((person) => [person.id, person.name]));
  const ids = [...nameOf.keys()];
  const [stored, listed] = await Promise.all([
    db
      .select({ creatorId: mediaCredits.creatorId, ...titleSummary })
      .from(mediaCredits)
      .innerJoin(media, eq(media.id, mediaCredits.mediaId))
      .where(
        and(inArray(mediaCredits.creatorId, ids), inArray(mediaCredits.job, LEADING_JOBS), hasPage),
      )
      .orderBy(desc(media.releaseYear))
      .limit(MAX_WORKS),
    db
      .select({
        creatorId: creatorCredits.creatorId,
        type: creatorCredits.type,
        providerId: creatorCredits.providerId,
        title: creatorCredits.title,
        releaseDate: creatorCredits.releaseDate,
        releaseYear: creatorCredits.releaseYear,
        posterUrl: creatorCredits.posterUrl,
        backdropUrl: creatorCredits.backdropUrl,
      })
      .from(creatorCredits)
      .where(
        and(
          inArray(creatorCredits.creatorId, ids),
          sql`${creatorCredits.roles} && case when ${creatorCredits.type} = 'tv'
            then ${sql.param(SHOW_ROLES)}::text[] else ${sql.param(LEADING_ROLES)}::text[] end`,
        ),
      )
      .orderBy(desc(creatorCredits.releaseYear))
      .limit(MAX_WORKS),
  ]);

  const renownOf = new Map(pool.map((title) => [keyOf(title), title.renown]));
  const works = [...withPages(stored), ...listed.map((work) => ({ ...work, ...NO_ART }))];
  return works.flatMap((work) => {
    const name = nameOf.get(work.creatorId);
    const source = (name ? (seedsBy.get(name) ?? []) : [])
      .filter((seed) => seed.type !== work.type)
      .sort((a, b) => liking(b) - liking(a))[0];
    if (!name || !source) return [];
    return {
      ...pictureOf(work),
      source,
      matchKind: "creator" as const,
      creatorName: name,
      sharedGenres: [],
      score: CREATOR_SCORE * (0.7 + 0.1 * liking(source) + 0.2 * (renownOf.get(keyOf(work)) ?? 0)),
      group: `creator:${name}`,
    };
  });
}

/** Genres nearly everything has: they never make a match, only tip one that is already there. */
const BROAD: ReadonlySet<Genre> = new Set(["Action", "Adventure", "Comedy", "Drama", "Indie"]);
/** Genres that say how a title is made or for whom, not what it is about: two of them make a match. */
const LOOSE: ReadonlySet<Genre> = new Set([
  "Animation",
  "Family",
  "Puzzle",
  "Role-playing",
  "Shooter",
  "Simulation",
  "Strategy",
  "Thriller",
  "Young adult",
]);
/** Genres that set a title's whole tone: one of the pair having it and the other not counts against. */
const TONES: Genre[] = ["Animation", "Comedy", "Documentary", "Family", "Horror"];

/** What a game's description says its story is: IGDB's genres are about how it plays. */
const STORIES: [Genre, RegExp][] = [
  ["Crime", /\b(crime|criminal|detective|gangster|heist|mafia)s?\b/i],
  [
    "Fantasy",
    /\b(fantasy|magic|magical|dragons?|wizards?|sorcer(y|ers?)|elves|myth(ical|ology)?)\b/i,
  ],
  ["History", /\b(historical|medieval|feudal|ancient (greece|egypt|rome))\b/i],
  ["Horror", /\b(horror|terrifying|zombies?|haunted|undead)\b/i],
  ["Mystery", /\b(mystery|mysteries|investigat(e|ion|ing)|detective)\b/i],
  [
    "Science fiction",
    /\b(sci-?fi|science fiction|cyberpunk|galaxy|spaceships?|aliens?|dystopian|post-?apocalyptic|androids?)\b/i,
  ],
  ["War", /\b(world war|wwii|soldiers?|battlefields?)\b/i],
  ["Western", /\b(outlaws?|wild west|cowboys?|gunslingers?)\b/i],
];

/** One genre at a provider that puts two together: "Sci-Fi & Fantasy" says it is one of them. */
const PAIRED = [
  { word: "Sci-Fi & Fantasy", genres: ["Science fiction", "Fantasy"] },
  { word: "War & Politics", genres: ["War"] },
] satisfies { word: string; genres: Genre[] }[];

export type Taste = { sure: Genre[]; likely: Genre[] };

/** What a title is about, as far as its provider says: the genres that are certain, and the likely ones. */
export function tasteOf(title: {
  type: MediaType;
  genres: string[];
  overview?: string | null;
}): Taste {
  const all = genresOf(title.genres);
  const paired = PAIRED.filter(({ word }) => title.genres.includes(word)).flatMap(
    ({ genres }): Genre[] => genres,
  );
  const told =
    title.type === "game"
      ? STORIES.filter(([, words]) => words.test(title.overview ?? "")).map(([genre]) => genre)
      : [];
  const likely = [...paired, ...told.filter((genre) => !all.includes(genre))];
  return { sure: all.filter((genre) => !likely.includes(genre)), likely };
}

const LIKELY_WEIGHT = 3;
const ENOUGH_SHARED = 4;
const CLOSE_ENOUGH = 0.6;
const OFF_TONE = 0.75;

/** How alike two titles are by genre, 0 to 1, and the genres that say so; null where they are not. */
export function genreMatch(
  liked: Taste,
  other: Taste,
): { closeness: number; shared: Genre[] } | null {
  const everyOne = ({ sure, likely }: Taste) => [...sure, ...likely];
  const weightOf = (genre: Genre) => {
    if (BROAD.has(genre)) return 1;
    if (LOOSE.has(genre)) return 2;
    return liked.likely.includes(genre) || other.likely.includes(genre) ? LIKELY_WEIGHT : 4;
  };
  const weigh = (genres: Genre[]) => genres.reduce((sum, genre) => sum + weightOf(genre), 0);
  const shared = everyOne(liked)
    .filter((genre) => everyOne(other).includes(genre))
    .sort((a, b) => weightOf(b) - weightOf(a) || a.localeCompare(b));
  const telling = shared.filter((genre) => !BROAD.has(genre));
  const about = telling.filter((genre) => !LOOSE.has(genre));
  if (weigh(shared) < ENOUGH_SHARED || (about.length === 0 && telling.length < 2)) return null;
  const offTone = TONES.filter(
    (tone) => everyOne(liked).includes(tone) !== everyOne(other).includes(tone),
  ).length;
  const closeness =
    (weigh(shared) / Math.sqrt(weigh(everyOne(liked)) * weigh(everyOne(other)))) *
    OFF_TONE ** offTone;
  return closeness < CLOSE_ENOUGH ? null : { closeness, shared: telling };
}

type Pooled = Pictured & { genres: string[]; overview: string | null; renown: number };

const POSITIONS_PER_PAGE = 1000;
const LIKED_BY_MOST = 28;
const DISLIKED_BY_MOST = 24;
const MAX_CATALOG_POOL = 600;

/** Well-known titles already stored, each with how well thought of it is, 0 to 1. */
async function wellKnownTitles(db: Database): Promise<Pooled[]> {
  const [shelved, stored] = await Promise.all([
    db
      .select({
        type: discoverTitles.type,
        providerId: discoverTitles.providerId,
        title: discoverTitles.title,
        releaseDate: discoverTitles.releaseDate,
        releaseYear: discoverTitles.releaseYear,
        posterUrl: discoverTitles.posterUrl,
        backdropUrl: discoverTitles.backdropUrl,
        genres: discoverTitles.genres,
        shelf: discoverTitles.shelf,
        position: discoverTitles.position,
      })
      .from(discoverTitles)
      .where(
        or(like(discoverTitles.shelf, "acclaimed:%"), like(discoverTitles.shelf, "trending:%")),
      ),
    db
      .select({
        ...titleSummary,
        genres: media.genres,
        overview: media.overview,
        sequel: sql<boolean>`exists (select 1 from ${mediaLinks}
          where ${mediaLinks.fromMediaId} = ${media.id} and ${mediaLinks.kind} = 'sequel_of')`,
        average: sql<
          number | null
        >`avg(${ratings.value}) filter (where ${countsInAverage(ratings)})::float`,
      })
      .from(media)
      .leftJoin(ratings, and(eq(ratings.mediaId, media.id), isNull(ratings.episodeId)))
      .where(and(hasPage, sql`cardinality(${media.genres}) > 0`))
      .groupBy(media.id)
      .orderBy(
        sql`count(${ratings.id}) filter (where ${countsInAverage(ratings)}) desc`,
        desc(media.createdAt),
      )
      .limit(MAX_CATALOG_POOL),
  ]);

  const pool = new Map<string, Pooled>();
  for (const { shelf, position, ...title } of shelved) {
    const acclaimed = shelf.startsWith("acclaimed:");
    const place = 1 - Math.min(1, (position % POSITIONS_PER_PAGE) / 40);
    const renown = acclaimed ? 0.8 + place / 5 : isUnreleased(title) ? 0.1 : 0.3 + place / 5;
    const known = pool.get(keyOf(title));
    if (!known || renown > known.renown)
      pool.set(keyOf(title), { ...title, ...NO_ART, overview: null, renown });
  }
  for (const { average, genres, overview, sequel, ...title } of withPages(stored)) {
    const known = pool.get(keyOf(title));
    // Nobody starts a story at its second part.
    if (sequel || (average !== null && average < DISLIKED_BY_MOST)) {
      pool.delete(keyOf(title));
      continue;
    }
    const renown = average !== null && average >= LIKED_BY_MOST ? 0.8 : 0.35;
    pool.set(keyOf(title), {
      ...pictureOf(title),
      genres,
      overview,
      renown: Math.max(renown, known?.renown ?? 0),
    });
  }
  return [...pool.values()];
}

async function ofTheSameTaste(
  db: Database,
  seeds: CrossSeed[],
  pool: Pooled[],
): Promise<Candidate[]> {
  if (seeds.length === 0) return [];
  const rows = await db
    .select({ id: media.id, type: media.type, genres: media.genres, overview: media.overview })
    .from(media)
    .where(
      inArray(
        media.id,
        seeds.map((seed) => seed.mediaId),
      ),
    );
  const tastes = new Map(rows.map((row) => [row.id, tasteOf(row)]));
  return pool.flatMap((title) => {
    const taste = tasteOf(title);
    let best: Candidate | undefined;
    for (const seed of seeds) {
      const liked = tastes.get(seed.mediaId);
      if (!liked || seed.type === title.type) continue;
      const match = genreMatch(liked, taste);
      if (!match) continue;
      const score =
        TASTE_SCORE * match.closeness * (0.2 + 0.8 * title.renown) * (0.7 + 0.3 * liking(seed));
      if (score <= (best?.score ?? 0)) continue;
      best = {
        ...pictureOf(title),
        source: seed,
        matchKind: "taste",
        creatorName: null,
        sharedGenres: match.shared.slice(0, 2),
        score,
        group: `taste:${match.shared.slice(0, 2).join("+")}`,
      };
    }
    return best ?? [];
  });
}

const MOST_FOR_ONE_REASON = 6;
const REPEATS = { source: 0.6, group: 0.65, type: 0.85 };

/** The best first, each choice making the same reason, source, and medium count for less in the next. */
function varied(candidates: Candidate[], limit: number): Candidate[] {
  const left = [...candidates].sort(
    (a, b) =>
      b.score - a.score || a.title.localeCompare(b.title) || keyOf(a).localeCompare(keyOf(b)),
  );
  const used = { source: new Map<string, number>(), group: new Map(), type: new Map() };
  const worth = (pick: Candidate) =>
    pick.score *
    REPEATS.source ** (used.source.get(pick.source.mediaId) ?? 0) *
    REPEATS.group ** (used.group.get(pick.group) ?? 0) *
    REPEATS.type ** (used.type.get(pick.type) ?? 0);
  const count = (of: Map<string, number>, key: string) => of.set(key, (of.get(key) ?? 0) + 1);
  const reasons = new Map<string, number>();
  const chosen: Candidate[] = [];
  while (chosen.length < limit && left.length > 0) {
    let best = 0;
    let most = -1;
    left.forEach((pick, index) => {
      const value = worth(pick);
      if (value > most) [best, most] = [index, value];
    });
    const [pick] = left.splice(best, 1);
    if (!pick) break;
    const reason = `${pick.source.mediaId} ${pick.group}`;
    // A Youniverse is worth showing whole; the sixth title alike in one way is where that stops helping.
    if (pick.matchKind !== "universe" && (reasons.get(reason) ?? 0) >= MOST_FOR_ONE_REASON) {
      continue;
    }
    chosen.push(pick);
    count(reasons, reason);
    count(used.source, pick.source.mediaId);
    count(used.group, pick.group);
    count(used.type, pick.type);
  }
  return chosen;
}

type Options = {
  limit: number;
  /** Titles never to suggest, by `type:providerId`. */
  exclude: Set<string>;
  /** More titles to leave out of the matches by genre only. */
  excludeAlike?: Set<string>;
  types?: MediaType[];
  /** Whether a title fits the filters chosen, asked once its genres are known. */
  fits?: (title: { genres: string[]; releaseYear: number | null }) => boolean;
  /** The seeds whose genres count; every seed when left out. */
  tasteSeeds?: CrossSeed[];
};

/**
 * Titles of another medium than the seeds, best first: linked by a verified link, then by someone
 * who made both, then by genre. Everything is read from what is stored, so asking costs no provider
 * anything, and a longer list always starts with the shorter one.
 */
export async function findCrossPicks(
  db: Database,
  seeds: CrossSeed[],
  { limit, exclude, excludeAlike, types = [], fits, tasteSeeds = seeds }: Options,
): Promise<CrossPick[]> {
  if (seeds.length === 0 || limit <= 0) return [];
  const known = seeds.map(seedOf);
  const pool = await wellKnownTitles(db);
  const [linked, made, alike] = await Promise.all([
    inTheSameUniverse(db, known),
    fromTheSameCreator(db, known, pool),
    ofTheSameTaste(db, tasteSeeds.map(seedOf), pool),
  ]);

  const best = new Map<string, Candidate>();
  for (const pick of [...linked, ...made, ...alike]) {
    const key = keyOf(pick);
    if (pick.matchKind === "taste" && excludeAlike?.has(key)) continue;
    if (exclude.has(key) || (types.length > 0 && !types.includes(pick.type))) continue;
    if (pick.score > (best.get(key)?.score ?? 0)) best.set(key, pick);
  }
  const wanted = fits ? await fitting(db, [...best.values()], pool, fits) : [...best.values()];
  return varied(wanted, limit).map(({ score: _score, group: _group, ...pick }) => pick);
}

async function fitting(
  db: Database,
  picks: Candidate[],
  pool: Pooled[],
  fits: NonNullable<Options["fits"]>,
): Promise<Candidate[]> {
  const genresByKey = new Map(pool.map((title) => [keyOf(title), title.genres]));
  const unknown = picks.filter((pick) => !genresByKey.has(keyOf(pick)));
  if (unknown.length > 0) {
    const stored = await db
      .select({ type: media.type, providerId: media.providerId, genres: media.genres })
      .from(media)
      .where(
        inArray(
          media.providerId,
          unknown.map((pick) => pick.providerId),
        ),
      );
    for (const title of stored) genresByKey.set(keyOf(title), title.genres);
  }
  return picks.filter((pick) =>
    fits({ genres: genresByKey.get(keyOf(pick)) ?? [], releaseYear: pick.releaseYear }),
  );
}
