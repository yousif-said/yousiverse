import type { Database } from "@yousiverse/db";
import { providerUses } from "@yousiverse/db/schema";
import { ProviderError } from "@yousiverse/integrations/errors";
import { and, eq, gt, sql, sum } from "drizzle-orm";
import { addDays, usToday } from "../calendar/dates";
import { counted } from "../shared-cache";

// Watchmode allows 2,500 credits a month. Counted over any 31 days, so it holds whichever day the month starts on.
export const WATCHMODE_CREDITS = { perDay: 150, perMonth: 2_400 };
export const CHECKS_PER_PERSON_A_DAY = 40;
const MONTH_DAYS = 31;
const DAY_SECONDS = 24 * 60 * 60;

const used = sql`${providerUses.uses}`;
let warnedOn = "";

function refuse(today: string, limit: "day" | "month"): never {
  const key = `${today}:${limit}`;
  if (warnedOn !== key) {
    warnedOn = key;
    console.warn(
      `Watchmode's credits for the ${limit} are used up. Where to watch shows stored offers until there are more.`,
    );
  }
  throw new ProviderError("watchmode", "rate_limited", `credits for the ${limit} are used up`);
}

export async function spendWatchmode(db: Database, credits: number, askedBy?: string) {
  const today = usToday();
  const ofWatchmode = eq(providerUses.provider, "watchmode");
  const [spent] = await db
    .select({
      month: sum(providerUses.uses).mapWith(Number),
      today: sql<number>`coalesce(sum(${used}) filter (where ${providerUses.day} = ${today}), 0)::int`,
    })
    .from(providerUses)
    .where(and(ofWatchmode, gt(providerUses.day, addDays(today, -MONTH_DAYS))));
  if ((spent?.month ?? 0) + credits > WATCHMODE_CREDITS.perMonth) refuse(today, "month");
  if ((spent?.today ?? 0) + credits > WATCHMODE_CREDITS.perDay) refuse(today, "day");
  if (askedBy) {
    const checks = await counted(`watchmode:${askedBy}`, DAY_SECONDS);
    if (checks > CHECKS_PER_PERSON_A_DAY) {
      throw new ProviderError("watchmode", "rate_limited", "one person asked too often today");
    }
  }
  await db
    .insert(providerUses)
    .values({ provider: "watchmode", day: today, uses: credits })
    .onConflictDoUpdate({
      target: [providerUses.provider, providerUses.day],
      set: { uses: sql`${used} + ${credits}` },
    });
}
