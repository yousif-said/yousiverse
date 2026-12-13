import type { Database } from "@yousiverse/db";
import { availabilityChecks } from "@yousiverse/db/schema";
import { ProviderError } from "@yousiverse/integrations/errors";
import { eq, sql } from "drizzle-orm";

const RECHECK_AFTER_MS = 7 * 24 * 60 * 60 * 1000;

export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

export type AvailabilityCheck = {
  checkedAt: Date;

  outOfDate: boolean;
  lowestPriceCents: number | null;
};

export async function lockTitle(tx: Transaction, mediaId: string) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`availability:${mediaId}`}))`);
}

export async function recordCheck(
  tx: Transaction,
  mediaId: string,
  lowestPriceCents: number | null = null,
) {
  const values = { checkedAt: new Date(), lowestPriceCents };
  await tx
    .insert(availabilityChecks)
    .values({ mediaId, ...values })
    .onConflictDoUpdate({ target: availabilityChecks.mediaId, set: values });
}

function readCheck(db: Database, mediaId: string) {
  return db
    .select({
      checkedAt: availabilityChecks.checkedAt,
      lowestPriceCents: availabilityChecks.lowestPriceCents,
    })
    .from(availabilityChecks)
    .where(eq(availabilityChecks.mediaId, mediaId));
}

export async function ensureChecked(
  db: Database,
  mediaId: string,
  refresh: () => Promise<void>,

  maxAgeMs = RECHECK_AFTER_MS,
): Promise<AvailabilityCheck | null> {
  const [stored] = await readCheck(db, mediaId);
  if (stored && Date.now() - stored.checkedAt.getTime() < maxAgeMs) {
    return { ...stored, outOfDate: false };
  }

  try {
    await refresh();
  } catch (error) {
    if (!(error instanceof ProviderError)) throw error;
    console.warn(`Could not check availability for media ${mediaId}.`, error);
    return stored ? { ...stored, outOfDate: true } : null;
  }
  const [fresh] = await readCheck(db, mediaId);
  if (!fresh) throw new Error(`Refreshing availability for ${mediaId} recorded no check.`);
  return { ...fresh, outOfDate: false };
}
