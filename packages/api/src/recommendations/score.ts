import type { MediaType } from "@yousiverse/db/schema";

export const LIKED_FROM = 28;

export const DISLIKED_BELOW = 20;

export function seedWeight(rating: number): number {
  return (rating - 20) / 20;
}

export function positionWeight(position: number): number {
  return 1 / Math.sqrt(position + 1);
}

export type Vouch<Seed> = { seed: Seed; weight: number };
export type Scored<Title, Seed> = { title: Title; score: number; vouches: Vouch<Seed>[] };

type Listed<Title> = { seedId: string; position: number; title: Title };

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

const ONE_VOUCH_PICKS = 2;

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

export function mediumLeanings(counts: Partial<Record<MediaType, number>>) {
  const most = Math.max(0, ...Object.values(counts).map((count) => count ?? 0));
  return (type: MediaType) => ((counts[type] ?? 0) + 1) / (most + 1);
}

export function groupScore(fits: number[], leanings: number[]): number {
  if (fits.length === 0) return 0;
  const average = fits.reduce((sum, fit) => sum + fit, 0) / fits.length + Math.min(0, ...fits);
  const suited = fits.filter((fit) => fit > 0).length;
  const together = 1 + 0.25 * Math.max(0, suited - 1);
  const leastKeen = Math.min(1, ...leanings);
  return average * together * Math.sqrt(leastKeen);
}
