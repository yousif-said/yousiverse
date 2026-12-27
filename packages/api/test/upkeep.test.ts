import { db } from "@yousiverse/db";
import {
  media,
  providerAnswers,
  providerUses,
  similarChecks,
  similarTitles,
  users,
} from "@yousiverse/db/schema";
import { ProviderError } from "@yousiverse/integrations/errors";
import * as tmdb from "@yousiverse/integrations/tmdb";
import * as watchmode from "@yousiverse/integrations/watchmode";
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CHECKS_PER_PERSON_A_DAY,
  spendWatchmode,
  WATCHMODE_CREDITS,
} from "../src/availability/budget";
import { ensureStreamingOffers, findStreamableTitle } from "../src/availability/streaming";
import { addDays, usToday } from "../src/calendar/dates";
import { askedOnce, forgetSearches } from "../src/catalog/answers";
import { ensureImported } from "../src/catalog/import";
import { findOldTitles, findWatchmodeIds, runCatalogUpkeep } from "../src/catalog/upkeep";

const DAY_MS = 24 * 60 * 60 * 1000;
const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS);
const MATRIX = {
  type: "movie",
  provider: "tmdb",
  providerId: "603",
  title: "The Matrix",
  releaseDate: "1999-03-31",
} as const;

async function addMatrix(values: Partial<typeof media.$inferInsert> = {}) {
  const [row] = await db
    .insert(media)
    .values({ ...MATRIX, ...values })
    .returning({ id: media.id });
  if (!row) throw new Error("The title was not added.");
  return row.id;
}

const spentToday = async () => (await db.select().from(providerUses))[0]?.uses ?? 0;

beforeEach(async () => {
  await db.delete(media);
  await db.delete(users);
  await db.delete(providerUses);
  await db.delete(providerAnswers);
  await forgetSearches();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Watchmode's credits", () => {
  it("costs two credits by TMDB's number and one by Watchmode's own", async () => {
    const id = await addMatrix();
    const title = await findStreamableTitle(db, id);
    if (!title) throw new Error("The title cannot be streamed.");
    await ensureStreamingOffers(db, title);
    expect(await spentToday()).toBe(2);

    await ensureStreamingOffers(db, { ...title, watchmodeId: 1406847 }, { maxAgeMs: 0 });
    expect(await spentToday()).toBe(3);
  });

  it("goes back to TMDB's number when Watchmode no longer knows its own", async () => {
    const id = await addMatrix({ watchmodeId: 5 });
    vi.spyOn(watchmode, "getStreamingOffers").mockRejectedValueOnce(
      new ProviderError("watchmode", "not_found", "gone"),
    );
    const title = await findStreamableTitle(db, id);
    if (!title) throw new Error("The title cannot be streamed.");
    expect(await ensureStreamingOffers(db, title)).toMatchObject({ outOfDate: false });
    expect(await findStreamableTitle(db, id)).toMatchObject({ watchmodeId: null });
  });

  it("stops at the day's and the month's limit, says so once, and keeps showing what is stored", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const id = await addMatrix();
    const title = await findStreamableTitle(db, id);
    if (!title) throw new Error("The title cannot be streamed.");
    await ensureStreamingOffers(db, title);

    await db.update(providerUses).set({ uses: WATCHMODE_CREDITS.perDay });
    const ask = vi.spyOn(watchmode, "getStreamingOffers");
    expect(await ensureStreamingOffers(db, title, { maxAgeMs: 0 })).toMatchObject({
      outOfDate: true,
    });
    await ensureStreamingOffers(db, title, { maxAgeMs: 0 });
    expect(ask).not.toHaveBeenCalled();
    const said = warn.mock.calls.filter(([message]) => /credits for the day/.test(String(message)));
    expect(said).toHaveLength(1);

    await db.delete(providerUses);
    await db.insert(providerUses).values({
      provider: "watchmode",
      day: addDays(usToday(), -20),
      uses: WATCHMODE_CREDITS.perMonth,
    });
    await expect(spendWatchmode(db, 1)).rejects.toMatchObject({ kind: "rate_limited" });
  });

  it("does not let one person use up everyone's", async () => {
    for (let check = 0; check < CHECKS_PER_PERSON_A_DAY; check += 1) {
      await spendWatchmode(db, 1, "user-ada");
    }
    await expect(spendWatchmode(db, 1, "user-ada")).rejects.toMatchObject({ kind: "rate_limited" });
    await spendWatchmode(db, 1, "user-grace");
  });
});

describe("findWatchmodeIds", () => {
  it("numbers stored movies and shows, and reads the list once a week", async () => {
    const id = await addMatrix();
    const read = vi.spyOn(watchmode, "findTitleIds");
    expect(await findWatchmodeIds(db)).toBe(1);
    expect(await findStreamableTitle(db, id)).toMatchObject({ watchmodeId: 1406847 });

    await db.update(media).set({ watchmodeId: null });
    expect(await findWatchmodeIds(db)).toBe(0);
    await db.update(providerAnswers).set({ fetchedAt: daysAgo(8) });
    expect(await findWatchmodeIds(db)).toBe(1);
    expect(read).toHaveBeenCalledTimes(2);
  });
});

describe("kept search answers", () => {
  it("are shared between servers for a day, then forgotten", async () => {
    const ask = vi.fn(async () => ["The Matrix"]);
    await askedOnce("movie+tv:the matrix", ask);
    const kept = await db.select().from(providerAnswers);
    expect(kept.map((row) => row.answer)).toEqual([["The Matrix"]]);

    await forgetSearches();
    await db.insert(providerAnswers).values(kept);
    expect(await askedOnce("movie+tv:the matrix", ask)).toEqual(["The Matrix"]);
    expect(ask).toHaveBeenCalledTimes(1);

    await db.update(providerAnswers).set({ fetchedAt: daysAgo(2) });
    await runCatalogUpkeep(db, (_name, work) => work());
    expect(await db.select().from(providerAnswers)).toEqual([]);
  });
});

describe("how long a stored title is kept", () => {
  it("is a week, or a month once nothing about it is likely to change", async () => {
    const fetched = vi.spyOn(tmdb, "getMovie");
    await addMatrix({ syncedAt: daysAgo(20), artHue: 1, creditedAt: new Date() });
    await ensureImported(db, { type: "movie", providerId: "603" });
    expect(fetched).not.toHaveBeenCalled();

    await db.update(media).set({ releaseDate: usToday() });
    await ensureImported(db, { type: "movie", providerId: "603" });
    expect(fetched).toHaveBeenCalledTimes(1);

    await db.update(media).set({ syncedAt: daysAgo(31) });
    await ensureImported(db, { type: "movie", providerId: "603" });
    expect(fetched).toHaveBeenCalledTimes(2);
  });
});

describe("runCatalogUpkeep", () => {
  it("fetches TMDB titles again before they are six months old, and drops old suggestions", async () => {
    const id = await addMatrix({ syncedAt: daysAgo(160) });
    await addMatrix({ providerId: "604", syncedAt: daysAgo(100) });
    await db.insert(similarChecks).values({ mediaId: id, checkedAt: daysAgo(160) });
    await db
      .insert(similarTitles)
      .values({ mediaId: id, position: 0, type: "movie", providerId: "604", title: "Reloaded" });
    expect(await findOldTitles(db)).toEqual([{ type: "movie", providerId: "603" }]);

    const result = await runCatalogUpkeep(db, (_name, work) => work());
    expect(result).toMatchObject({ refreshed: 1, similarForgotten: 1, numbered: 2 });
    expect(await findOldTitles(db)).toEqual([]);
    expect(await db.select().from(similarTitles)).toEqual([]);
    const [stored] = await db
      .select({ syncedAt: media.syncedAt })
      .from(media)
      .where(eq(media.id, id));
    expect(stored?.syncedAt?.getTime()).toBeGreaterThan(daysAgo(1).getTime());
  });
});
