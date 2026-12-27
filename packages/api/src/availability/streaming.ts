import type { Database } from "@yousiverse/db";
import { media, streamingOffers, streamingServices } from "@yousiverse/db/schema";
import { ProviderError } from "@yousiverse/integrations/errors";
import { getStreamingOffers, type StreamingOffer } from "@yousiverse/integrations/watchmode";
import { eq, inArray } from "drizzle-orm";
import { spendWatchmode } from "./budget";
import { ensureChecked, lockTitle, recordCheck } from "./check";

export type StreamableTitle = {
  id: string;
  type: "movie" | "tv";
  providerId: string;
  watchmodeId: number | null;
};

const CREDITS_BY_WATCHMODE_ID = 1;
const CREDITS_BY_TMDB_ID = 2;

async function saveOffers(db: Database, mediaId: string, offers: StreamingOffer[]) {
  await db.transaction(async (tx) => {
    await lockTitle(tx, mediaId);
    await tx.delete(streamingOffers).where(eq(streamingOffers.mediaId, mediaId));

    if (offers.length > 0) {
      const services = new Map(offers.map((offer) => [offer.serviceId, offer.serviceName]));
      await tx
        .insert(streamingServices)
        .values([...services].map(([watchmodeId, name]) => ({ watchmodeId, name })))
        .onConflictDoNothing({ target: streamingServices.watchmodeId });
      const saved = await tx
        .select({ id: streamingServices.id, watchmodeId: streamingServices.watchmodeId })
        .from(streamingServices)
        .where(inArray(streamingServices.watchmodeId, [...services.keys()]));
      const serviceIds = new Map(saved.map((service) => [service.watchmodeId, service.id]));

      await tx.insert(streamingOffers).values(
        offers.flatMap((offer) => {
          const serviceId = serviceIds.get(offer.serviceId);
          return serviceId
            ? { mediaId, serviceId, kind: offer.kind, priceCents: offer.priceCents, url: offer.url }
            : [];
        }),
      );
    }
    await recordCheck(tx, mediaId);
  });
}

async function fetchOffers(
  db: Database,
  title: StreamableTitle,
  askedBy?: string,
): Promise<StreamingOffer[]> {
  const { type, providerId, watchmodeId } = title;
  await spendWatchmode(db, watchmodeId ? CREDITS_BY_WATCHMODE_ID : CREDITS_BY_TMDB_ID, askedBy);
  try {
    return await getStreamingOffers(type, providerId, watchmodeId);
  } catch (error) {
    if (!(error instanceof ProviderError) || error.kind !== "not_found") throw error;
    if (watchmodeId === null) return [];
    // Watchmode dropped or renumbered the title: forget the number, and look it up again by TMDB's.
    await db.update(media).set({ watchmodeId: null }).where(eq(media.id, title.id));
    return fetchOffers(db, { ...title, watchmodeId: null }, askedBy);
  }
}

export function ensureStreamingOffers(
  db: Database,
  title: StreamableTitle,
  { maxAgeMs, askedBy }: { maxAgeMs?: number; askedBy?: string } = {},
) {
  return ensureChecked(
    db,
    title.id,
    async () => saveOffers(db, title.id, await fetchOffers(db, title, askedBy)),
    maxAgeMs,
  );
}

export async function findStreamableTitle(
  db: Database,
  mediaId: string,
): Promise<StreamableTitle | null> {
  const [title] = await db
    .select({
      id: media.id,
      type: media.type,
      provider: media.provider,
      providerId: media.providerId,
      watchmodeId: media.watchmodeId,
    })
    .from(media)
    .where(eq(media.id, mediaId));
  if (title?.provider !== "tmdb" || !title.providerId) return null;
  if (title.type !== "movie" && title.type !== "tv") return null;
  const { id, type, providerId, watchmodeId } = title;
  return { id, type, providerId, watchmodeId };
}
