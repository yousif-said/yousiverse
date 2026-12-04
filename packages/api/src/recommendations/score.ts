import type { MediaType } from "@yousiverse/db/schema";

/**
 * How suggestions are weighed. A liked title (a "seed") vouches for each title its provider
 * calls similar. How much it vouches grows with the rating it was given and shrinks, slowly,
 * the further down the provider's list a title sits. A title several seeds vouch for adds
 * their votes up, so agreement between favorites is what rises to the top. A title rated
 * low counts against what is like it in the same way.
 */

/** A title counts as liked from 7 out of 10, in quarter points. */
export const LIKED_FROM = 28;

/** A title counts as disliked under 5 out of 10. */
export const DISLIKED_BELOW = 20;

/**
 * A 7 vouches with 0.4, a 10 with 1: a 10 counts two and a half times a 7. Under 5 it
 * counts against, down to -1 for a 0.
 */
export function seedWeight(rating: number): number {
  return (rating - 20) / 20;
}

/** First on a provider's list counts 1, fourth a half, sixteenth a quarter. */
export function positionWeight(position: number): number {
  return 1 / Math.sqrt(position + 1);
}

export type Vouch<Seed> = { seed: Seed; weight: number };
export type Scored<Title, Seed> = { title: Title; score: number; vouches: Vouch<Seed>[] };

type Listed<Title> = { seedId: string; position: number; title: Title };

/**
 * Adds up what every seed says about every title, keyed by `keyOf`. A title's vouches are
 * the seeds that count for it, strongest first; seeds against it only lower its score.
 * `rating` gives a seed's rating in quarter points.
 */
export function scoreSimilar<Title, Seed extends { mediaId: string }>(
  seeds: Seed[],
  listed: Listed<Title>[],
  rating: (seed: Seed) => number,
  keyOf: (title: Title) => string,
): Map<string, Scored<Title, Seed>> {
  const seedOf = new Map(seeds.map((seed) => [seed.mediaId, seed]));
  const scored = new Map<string, Scored<Title, Seed>>();
  for (const { seedId, position, title } of listed) {
    const seed = seedOf.get(seedId);
    if (!seed) continue;
    const weight = seedWeight(rating(seed)) * positionWeight(position);
    const key = keyOf(title);
    const entry = scored.get(key) ?? { title, score: 0, vouches: [] };
    entry.score += weight;
    if (weight > 0) entry.vouches.push({ seed, weight });
    scored.set(key, entry);
  }
  for (const entry of scored.values()) entry.vouches.sort((a, b) => b.weight - a.weight);
  return scored;
}

/**
 * Takes turns between the media, each in the order given, until there are `max`. Someone who
 * rates books highest still gets suggestions drawn from the films and games they loved.
 */
export function dealByMedium<Item>(
  items: Item[],
  typeOf: (item: Item) => MediaType,
  max: number,
): Item[] {
  const piles = new Map<MediaType, Item[]>();
  for (const item of items) piles.set(typeOf(item), [...(piles.get(typeOf(item)) ?? []), item]);
  const dealt: Item[] = [];
  for (let turn = 0; dealt.length < Math.min(max, items.length); turn++) {
    for (const pile of piles.values()) {
      const item = pile[turn];
      if (item && dealt.length < max) dealt.push(item);
    }
  }
  return dealt;
}

/**
 * Keeps one book per author, the first given. What is "similar" to a book is its author's other
 * books, so two by one author would only say the same thing twice and look like agreement.
 */
export function onePerAuthor<Seed extends { mediaId: string }>(
  seeds: Seed[],
  authorOf: Map<string, string | null>,
): Seed[] {
  const heard = new Set<string>();
  return seeds.filter((seed) => {
    const author = authorOf.get(seed.mediaId);
    if (!author) return true;
    if (heard.has(author)) return false;
    heard.add(author);
    return true;
  });
}

/** How many titles of one medium can be top picks on the word of a single favorite. */
const ONE_VOUCH_PICKS = 2;

/**
 * The best of the suggestions, whatever their medium: titles several favorites vouch for, then
 * each medium's few strongest, dealt out so that no medium fills the row. Expects the strongest
 * first.
 */
export function topPicks<Entry extends { title: { type: MediaType }; vouches: unknown[] }>(
  ranked: Entry[],
  max: number,
): Entry[] {
  const alone: Partial<Record<MediaType, number>> = {};
  const eligible = ranked.filter(({ title, vouches }) => {
    if (vouches.length >= 2) return true;
    alone[title.type] = (alone[title.type] ?? 0) + 1;
    return (alone[title.type] ?? 0) <= ONE_VOUCH_PICKS;
  });
  return dealByMedium(eligible, ({ title }) => title.type, max);
}

/**
 * How much a person goes for each medium, from how many titles of it they keep: 1 for the
 * medium they keep most of, less for the others, never 0, so a medium they have not tried
 * yet is played down rather than ruled out.
 */
export function mediumLeanings(counts: Partial<Record<MediaType, number>>) {
  const most = Math.max(0, ...Object.values(counts).map((count) => count ?? 0));
  return (type: MediaType) => ((counts[type] ?? 0) + 1) / (most + 1);
}

/**
 * How well a title suits a whole group, from how well it suits each of them (each -1 to 1, a
 * person's best match being 1, and below 0 when it is like what they disliked). It is the
 * average, so a title for everyone beats a title that is perfect for one person, and a
 * little more for each extra person it suits. The person it suits least counts twice when
 * it is against their taste, since one unhappy person spoils it for the group. It is held
 * back by the medium the least keen of them goes for least, so nobody is left out. At 0 or
 * below, the title is not for this group.
 */
export function groupScore(fits: number[], leanings: number[]): number {
  if (fits.length === 0) return 0;
  const average = fits.reduce((sum, fit) => sum + fit, 0) / fits.length + Math.min(0, ...fits);
  const suited = fits.filter((fit) => fit > 0).length;
  const together = 1 + 0.25 * Math.max(0, suited - 1);
  const leastKeen = Math.min(1, ...leanings);
  return average * together * Math.sqrt(leastKeen);
}
