import { Redis } from "@upstash/redis";
import { sharedCacheConfig } from "./env";

const redis = sharedCacheConfig ? new Redis(sharedCacheConfig) : null;

export async function remembered<T>(
  key: string,
  seconds: number,
  find: () => Promise<T>,
): Promise<T> {
  if (!redis) return find();
  try {
    const kept = await redis.get<T>(key);
    if (kept !== null) return kept;
  } catch (error) {
    console.error("The shared cache could not be read", error);
  }
  const found = await find();
  try {
    await redis.set(key, found, { ex: seconds });
  } catch (error) {
    console.error("The shared cache could not be written", error);
  }
  return found;
}

const MOST_COUNTED_HERE = 5000;
const countedHere = new Map<string, { count: number; until: number }>();

function countHere(key: string, seconds: number): number {
  const now = Date.now();
  const before = countedHere.get(key);
  const until = before && before.until > now ? before.until : now + seconds * 1000;
  const count = before && before.until > now ? before.count + 1 : 1;
  countedHere.delete(key);
  countedHere.set(key, { count, until });
  if (countedHere.size > MOST_COUNTED_HERE) {
    const [oldest] = countedHere.keys();
    if (oldest !== undefined) countedHere.delete(oldest);
  }
  return count;
}

/** Without the shared cache, or while it is down, each server counts on its own, so a limit is looser but never gone. */
export async function counted(key: string, seconds: number): Promise<number> {
  if (!redis) return countHere(key, seconds);
  const stretch = `${key}:${Math.floor(Date.now() / (seconds * 1000))}`;
  try {
    const [count] = await redis
      .pipeline()
      .incr(stretch)
      .expire(stretch, seconds)
      .exec<[number, number]>();
    return count;
  } catch (error) {
    console.error("The shared cache could not count", error);
    return countHere(key, seconds);
  }
}
