import { Redis } from "@upstash/redis";
import { sharedCacheConfig } from "./env";

const redis = sharedCacheConfig ? new Redis(sharedCacheConfig) : null;

/**
 * Gives what `find` gives, kept for `seconds` in Redis so every server can reuse it. Without
 * Redis (on a developer's machine, in tests) it simply calls `find`. If Redis cannot be
 * reached, the provider is asked as if nothing were kept, and the cause is logged.
 */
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

/**
 * Counts one more use under `key` in the current stretch of `seconds`, and says how many that
 * makes. Null without Redis, or when Redis cannot be reached: then nothing is being counted.
 */
export async function counted(key: string, seconds: number): Promise<number | null> {
  if (!redis) return null;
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
    return null;
  }
}
