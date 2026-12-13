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
