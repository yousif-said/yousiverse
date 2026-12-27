import type { Database } from "@yousiverse/db";
import { streamingServices } from "@yousiverse/db/schema";
import { ProviderError } from "@yousiverse/integrations/errors";
import { getStreamingServices } from "@yousiverse/integrations/watchmode";
import { count, max } from "drizzle-orm";
import { fromIncomingRow } from "../catalog/import";
import { spendWatchmode } from "./budget";

const RELIST_AFTER_MS = 30 * 24 * 60 * 60 * 1000;
const CHECK_CACHE_MS = 60 * 60 * 1000;

let freshUntil = 0;

export async function ensureServiceList(db: Database): Promise<boolean> {
  if (!process.env.VITEST && Date.now() < freshUntil) return true;

  const [stored] = await db
    .select({ listedAt: max(streamingServices.listedAt), logos: count(streamingServices.logoUrl) })
    .from(streamingServices);
  const listedAt = stored?.listedAt ?? null;
  const isFresh = listedAt !== null && Date.now() - listedAt.getTime() < RELIST_AFTER_MS;
  if (isFresh && stored?.logos) {
    freshUntil = Date.now() + CHECK_CACHE_MS;
    return true;
  }

  let services: Awaited<ReturnType<typeof getStreamingServices>>;
  try {
    await spendWatchmode(db, 1);
    services = await getStreamingServices();
  } catch (error) {
    if (!(error instanceof ProviderError)) throw error;
    console.warn("Could not refresh the list of streaming services.", error);
    return listedAt !== null;
  }
  if (services.length === 0) return listedAt !== null;

  const now = new Date();
  await db
    .insert(streamingServices)
    .values(
      services.map((service, rank) => ({
        watchmodeId: service.id,
        name: service.name,
        logoUrl: service.logoUrl,
        subscription: service.subscription,
        rank,
        listedAt: now,
      })),
    )
    .onConflictDoUpdate({
      target: streamingServices.watchmodeId,
      set: fromIncomingRow(["name", "logoUrl", "subscription", "rank", "listedAt"]),
    });
  freshUntil = Date.now() + CHECK_CACHE_MS;
  return true;
}
