import { createHash, randomBytes } from "node:crypto";
import { env as authEnv } from "@yousiverse/auth/env";
import type { Database } from "@yousiverse/db";
import {
  alerts,
  availabilityChecks,
  emailPreferences,
  games,
  media,
  users,
} from "@yousiverse/db/schema";
import { EmailLimitError, remainingToday, sendEmail } from "@yousiverse/email";
import { ProviderError } from "@yousiverse/integrations/errors";
import { and, asc, eq, inArray, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import { ensureGamePrices } from "../availability/game-prices";
import { ensureStreamingOffers } from "../availability/streaming";
import { sendPushToUsers } from "../push";
import { notSuspended } from "../visibility";
import { findMetAlerts } from "./conditions";
import { alertsEmail } from "./email";

const HOUR_MS = 60 * 60 * 1000;
const REFRESH_OLDER_THAN_MS = 20 * HOUR_MS;
// One Watchmode credit each once a title has its Watchmode number: about 1,400 a month of the 2,400 in budget.ts. The rest is for people opening titles.
export const STREAMING_REFRESHES_PER_RUN = 45;
export const GAME_REFRESHES_PER_RUN = 100;
export const PEOPLE_PER_BATCH = 10;

export type TitleToRefresh =
  | { id: string; type: "movie" | "tv"; providerId: string; watchmodeId: number | null }
  | { id: string; type: "game"; steamAppId: string | null };

export async function findTitlesToRefresh(db: Database): Promise<TitleToRefresh[]> {
  const stale = or(
    isNull(availabilityChecks.checkedAt),
    lt(availabilityChecks.checkedAt, new Date(Date.now() - REFRESH_OLDER_THAN_MS)),
  );
  const awaited = inArray(
    media.id,
    db.select({ mediaId: alerts.mediaId }).from(alerts).where(isNull(alerts.triggeredAt)),
  );
  const oldestFirst = [sql`${availabilityChecks.checkedAt} asc nulls first`, asc(media.id)];

  const [streaming, priced] = await Promise.all([
    db
      .select({
        id: media.id,
        type: media.type,
        providerId: media.providerId,
        watchmodeId: media.watchmodeId,
      })
      .from(media)
      .leftJoin(availabilityChecks, eq(availabilityChecks.mediaId, media.id))
      .where(
        and(
          awaited,
          stale,
          inArray(media.type, ["movie", "tv"]),
          eq(media.provider, "tmdb"),
          isNotNull(media.providerId),
        ),
      )
      .orderBy(...oldestFirst)
      .limit(STREAMING_REFRESHES_PER_RUN),
    db
      .select({ id: media.id, steamAppId: games.steamAppId })
      .from(media)
      .innerJoin(games, eq(games.mediaId, media.id))
      .leftJoin(availabilityChecks, eq(availabilityChecks.mediaId, media.id))
      .where(and(awaited, stale))
      .orderBy(...oldestFirst)
      .limit(GAME_REFRESHES_PER_RUN),
  ]);

  if (streaming.length === STREAMING_REFRESHES_PER_RUN) {
    console.warn(
      `Today's alert check stops at ${streaming.length} movies and shows. The rest wait.`,
    );
  }
  if (priced.length === GAME_REFRESHES_PER_RUN) {
    console.warn(`Today's alert check stops at ${priced.length} games. The rest wait.`);
  }

  return [
    ...streaming.flatMap((title) =>
      (title.type === "movie" || title.type === "tv") && title.providerId
        ? { ...title, type: title.type, providerId: title.providerId }
        : [],
    ),
    ...priced.map((game) => ({ ...game, type: "game" as const })),
  ];
}

export async function refreshTitles(db: Database, titles: TitleToRefresh[]) {
  const result = { refreshed: 0, failed: 0 };
  for (const title of titles) {
    const check =
      title.type === "game"
        ? await ensureGamePrices(db, title, REFRESH_OLDER_THAN_MS)
        : await ensureStreamingOffers(db, title, { maxAgeMs: REFRESH_OLDER_THAN_MS });
    if (check && !check.outOfDate) result.refreshed += 1;
    else result.failed += 1;
  }
  return result;
}

export async function triggerMetAlerts(db: Database): Promise<number> {
  const met = await findMetAlerts(db);
  const triggeredAt = new Date();
  for (const { alertId, outcome } of met) {
    await db
      .update(alerts)
      .set({ triggeredAt, outcome })
      .where(and(eq(alerts.id, alertId), isNull(alerts.triggeredAt)));
  }
  return met.length;
}

const newUnsubscribeToken = () => randomBytes(24).toString("base64url");

export async function ensureEmailPreferences(db: Database, userId: string) {
  await db
    .insert(emailPreferences)
    .values({ userId, unsubscribeToken: newUnsubscribeToken() })
    .onConflictDoNothing({ target: emailPreferences.userId });
  const [preferences] = await db
    .select()
    .from(emailPreferences)
    .where(eq(emailPreferences.userId, userId));
  if (!preferences) throw new Error(`No email preferences for user ${userId}.`);
  return preferences;
}

type Notified = "emailed" | "muted" | "deferred" | "failed";

async function notifyPerson(db: Database, userId: string): Promise<Notified> {
  const [pending, preferences, [user]] = await Promise.all([
    db
      .select({
        id: alerts.id,
        outcome: alerts.outcome,
        title: media.title,
        type: media.type,
        providerId: media.providerId,
      })
      .from(alerts)
      .innerJoin(media, eq(media.id, alerts.mediaId))
      .where(
        and(eq(alerts.userId, userId), isNotNull(alerts.triggeredAt), isNull(alerts.notifiedAt)),
      )
      .orderBy(asc(media.title), asc(alerts.id)),
    ensureEmailPreferences(db, userId),
    db.select({ email: users.email }).from(users).where(eq(users.id, userId)),
  ]);
  const settle = () =>
    db
      .update(alerts)
      .set({ notifiedAt: new Date() })
      .where(
        inArray(
          alerts.id,
          pending.map((alert) => alert.id),
        ),
      );

  const news = pending.flatMap(({ outcome, providerId, title, type }) =>
    outcome && providerId ? { outcome, providerId, title, type } : [],
  );
  // Settled before the push goes out, so a run that is retried never sends the push twice.
  const settleAndPush = async () => {
    await settle();
    const [first] = news;
    if (!first) return;
    await sendPushToUsers(
      db,
      [userId],
      news.length === 1
        ? { title: first.title, body: first.outcome, path: "/notifications" }
        : {
            title: "Alerts ready",
            body: `${news.length} titles matched your alerts`,
            path: "/notifications",
          },
    );
  };
  if (!user || !preferences.alertEmails || news.length === 0) {
    if (pending.length > 0) await settleAndPush();
    return "muted";
  }

  const alertIds = pending.map((alert) => alert.id).sort();
  const idempotencyKey = `alerts-${createHash("sha256").update(alertIds.join()).digest("hex")}`;
  try {
    await sendEmail(db, {
      to: user.email,
      kind: "alerts",
      content: alertsEmail(news, {
        origin: authEnv.BETTER_AUTH_URL,
        unsubscribeToken: preferences.unsubscribeToken,
      }),
      idempotencyKey,
    });
  } catch (error) {
    if (error instanceof EmailLimitError) return "deferred";
    if (error instanceof ProviderError) {
      console.error("Could not send one person's alert email.", error);
      return "failed";
    }
    throw error;
  }
  await settleAndPush();
  return "emailed";
}

export async function notifyNextPeople(db: Database, skip = 0) {
  const result = { emailed: 0, muted: 0, failed: 0, finished: false };
  if ((await remainingToday(db, "alerts")) === 0) {
    const muted = await db
      .selectDistinct({ userId: alerts.userId })
      .from(alerts)
      .innerJoin(emailPreferences, eq(emailPreferences.userId, alerts.userId))
      .where(
        and(
          isNotNull(alerts.triggeredAt),
          isNull(alerts.notifiedAt),
          eq(emailPreferences.alertEmails, false),
          notSuspended(alerts.userId),
        ),
      )
      .limit(PEOPLE_PER_BATCH);
    for (const { userId } of muted) await notifyPerson(db, userId);
    return { ...result, muted: muted.length, finished: muted.length === 0 };
  }

  const people = await db
    .selectDistinct({ userId: alerts.userId })
    .from(alerts)
    .where(
      and(isNotNull(alerts.triggeredAt), isNull(alerts.notifiedAt), notSuspended(alerts.userId)),
    )
    .orderBy(asc(alerts.userId))
    .limit(PEOPLE_PER_BATCH)
    .offset(skip);
  for (const { userId } of people) {
    const outcome = await notifyPerson(db, userId);
    if (outcome === "deferred") return { ...result, finished: true };
    result[outcome] += 1;
  }
  return { ...result, finished: people.length < PEOPLE_PER_BATCH };
}
