import type { Database } from "@yousiverse/db";
import { gameDeals, games } from "@yousiverse/db/schema";
import { type GamePrices, getGamePrices } from "@yousiverse/integrations/itad";
import { eq } from "drizzle-orm";
import { ensureChecked, lockTitle, recordCheck } from "./check";

const NO_PRICES: GamePrices = { lowestEverCents: null, deals: [] };

async function savePrices(db: Database, mediaId: string, prices: GamePrices) {
  await db.transaction(async (tx) => {
    await lockTitle(tx, mediaId);
    await tx.delete(gameDeals).where(eq(gameDeals.mediaId, mediaId));
    if (prices.deals.length > 0) {
      await tx.insert(gameDeals).values(prices.deals.map((deal) => ({ mediaId, ...deal })));
    }
    await recordCheck(tx, mediaId, prices.lowestEverCents);
  });
}

export function ensureGamePrices(
  db: Database,
  game: { id: string; steamAppId: string | null },
  maxAgeMs?: number,
) {
  return ensureChecked(
    db,
    game.id,
    async () => {
      const prices = game.steamAppId ? await getGamePrices(game.steamAppId) : null;
      await savePrices(db, game.id, prices ?? NO_PRICES);
    },
    maxAgeMs,
  );
}

export async function findGame(db: Database, mediaId: string) {
  const [game] = await db
    .select({ id: games.mediaId, steamAppId: games.steamAppId })
    .from(games)
    .where(eq(games.mediaId, mediaId));
  return game ?? null;
}
