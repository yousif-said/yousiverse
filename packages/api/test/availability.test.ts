import { db } from "@yousiverse/db";
import {
  availabilityChecks,
  gameDeals,
  games,
  media,
  streamingOffers,
  streamingServices,
} from "@yousiverse/db/schema";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { anonymous, signedIn } from "./helpers";

async function addTitle(values: typeof media.$inferInsert) {
  const [title] = await db.insert(media).values(values).returning({ id: media.id });
  if (!title) throw new Error("The title was not created.");
  return title.id;
}

const DAY_MS = 24 * 60 * 60 * 1000;

describe("availability.streaming", () => {
  beforeEach(async () => {
    await db.delete(media);
    await db.delete(streamingServices);
  });

  it("lists where a movie can be watched, grouped by kind and cheapest first", async () => {
    const mediaId = await addTitle({
      type: "movie",
      title: "The Matrix",
      provider: "tmdb",
      providerId: "603",
    });

    const result = await signedIn.availability.streaming({ mediaId });

    expect(result.outOfDate).toBe(false);
    const kinds = result.offers?.map((offer) => offer.kind) ?? [];
    expect([...new Set(kinds)]).toEqual(["subscription", "free", "rent", "buy"]);
    const rentalPrices = (result.offers ?? [])
      .filter((offer) => offer.kind === "rent")
      .map((offer) => offer.priceCents ?? 0);
    expect(rentalPrices).toEqual([...rentalPrices].sort((a, b) => a - b));
    expect(result.offers).toContainEqual(
      expect.objectContaining({ service: "Amazon", kind: "rent", priceCents: 499 }),
    );
  });

  it("keeps the stored offers for a week instead of asking the provider again", async () => {
    const mediaId = await addTitle({
      type: "movie",
      title: "The Matrix",
      provider: "tmdb",
      providerId: "603",
    });
    await signedIn.availability.streaming({ mediaId });
    await db.delete(streamingOffers);

    expect(await signedIn.availability.streaming({ mediaId })).toMatchObject({ offers: [] });

    await db
      .update(availabilityChecks)
      .set({ checkedAt: new Date(Date.now() - 8 * DAY_MS) })
      .where(eq(availabilityChecks.mediaId, mediaId));
    const refreshed = await signedIn.availability.streaming({ mediaId });
    expect(refreshed.offers?.length).toBeGreaterThan(0);
  });

  it("answers with no offers for a title the provider does not know", async () => {
    const mediaId = await addTitle({
      type: "movie",
      title: "Unknown",
      provider: "tmdb",
      providerId: "999999999",
    });

    expect(await signedIn.availability.streaming({ mediaId })).toMatchObject({ offers: [] });
    expect(await db.select().from(availabilityChecks)).toHaveLength(1);
  });

  it("says the answer is unknown when the provider cannot be reached and nothing is stored", async () => {
    // No response is recorded for this title, so the request fails like an outage would.
    const mediaId = await addTitle({
      type: "movie",
      title: "Offline",
      provider: "tmdb",
      providerId: "424242",
    });

    expect(await signedIn.availability.streaming({ mediaId })).toEqual({ offers: null });
  });

  it("answers everyone when a new title is opened by several people at once", async () => {
    const mediaId = await addTitle({
      type: "movie",
      title: "The Matrix",
      provider: "tmdb",
      providerId: "603",
    });

    const answers = await Promise.all(
      Array.from({ length: 5 }, () => signedIn.availability.streaming({ mediaId })),
    );

    const [first] = answers;
    expect(first?.offers?.length).toBeGreaterThan(0);
    for (const answer of answers) expect(answer.offers).toHaveLength(first?.offers?.length ?? 0);
  });

  it("serves the stored offers, marked out of date, when a recheck fails", async () => {
    const mediaId = await addTitle({
      type: "movie",
      title: "Offline",
      provider: "tmdb",
      providerId: "424242",
    });
    const [service] = await db
      .insert(streamingServices)
      .values({ watchmodeId: 203, name: "Netflix" })
      .returning();
    if (!service) throw new Error("The service was not created.");
    await db.insert(streamingOffers).values({
      mediaId,
      serviceId: service.id,
      kind: "subscription",
      url: "https://www.netflix.com/title/1",
    });
    await db
      .insert(availabilityChecks)
      .values({ mediaId, checkedAt: new Date(Date.now() - 8 * DAY_MS) });

    expect(await signedIn.availability.streaming({ mediaId })).toMatchObject({
      outOfDate: true,
      offers: [{ service: "Netflix", kind: "subscription", priceCents: null }],
    });
  });

  it("gives each offer its service's logo once the list of services has one", async () => {
    const mediaId = await addTitle({
      type: "movie",
      title: "The Matrix",
      provider: "tmdb",
      providerId: "603",
    });

    const { offers } = await signedIn.availability.streaming({ mediaId });

    const amazon = offers?.find((offer) => offer.service === "Amazon" && offer.kind === "rent");
    expect(amazon?.logoUrl).toMatch(/^https:\/\/cdn\.watchmode\.com\//);
  });

  it("leaves the logo empty for a service that is not in the list of services", async () => {
    const mediaId = await addTitle({
      type: "movie",
      title: "Offline",
      provider: "tmdb",
      providerId: "424242",
    });
    const [service] = await db
      .insert(streamingServices)
      .values({ watchmodeId: 999_999, name: "Corner Video" })
      .returning();
    if (!service) throw new Error("The service was not created.");
    await db.insert(streamingOffers).values({
      mediaId,
      serviceId: service.id,
      kind: "rent",
      priceCents: 299,
      url: "https://corner-video.example/1",
    });
    await db.insert(availabilityChecks).values({ mediaId, checkedAt: new Date() });

    expect(await signedIn.availability.streaming({ mediaId })).toMatchObject({
      offers: [{ service: "Corner Video", logoUrl: null, priceCents: 299 }],
    });
  });

  it("has nothing for games, books, or titles that do not exist", async () => {
    const gameId = await addTitle({
      type: "game",
      title: "Hades",
      provider: "igdb",
      providerId: "113112",
    });

    await expect(signedIn.availability.streaming({ mediaId: gameId })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(
      signedIn.availability.streaming({ mediaId: "00000000-0000-4000-8000-000000000000" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

async function addGame(steamAppId: string | null) {
  const mediaId = await addTitle({ type: "game", title: "Hades", provider: "igdb" });
  await db.insert(games).values({ mediaId, steamAppId });
  return mediaId;
}

describe("availability for a signed-out visitor", () => {
  beforeEach(async () => {
    await db.delete(media);
    await db.delete(streamingServices);
  });

  it("does not ask the provider about a title nobody signed in has opened", async () => {
    const mediaId = await addTitle({
      type: "movie",
      title: "The Matrix",
      provider: "tmdb",
      providerId: "603",
    });

    expect(await anonymous.availability.streaming({ mediaId })).toEqual({ offers: null });
    expect(await db.$count(availabilityChecks)).toBe(0);
  });

  it("shows the stored offers, and says so once they are over a week old", async () => {
    const mediaId = await addTitle({
      type: "movie",
      title: "The Matrix",
      provider: "tmdb",
      providerId: "603",
    });
    const fetched = await signedIn.availability.streaming({ mediaId });

    const seen = await anonymous.availability.streaming({ mediaId });
    expect(seen.offers).toHaveLength(fetched.offers?.length ?? 0);
    expect(seen).toMatchObject({ outOfDate: false, subscriptionCount: null });

    const lastChecked = new Date(Date.now() - 8 * DAY_MS);
    await db.update(availabilityChecks).set({ checkedAt: lastChecked });
    expect(await anonymous.availability.streaming({ mediaId })).toMatchObject({
      outOfDate: true,
      checkedAt: lastChecked,
    });
  });
});

describe("availability.gamePrices", () => {
  beforeEach(async () => {
    await db.delete(media);
  });

  it("lists a game's PC store prices, cheapest first, with its lowest price ever", async () => {
    const mediaId = await addGame("1145360");

    const result = await signedIn.availability.gamePrices({ mediaId });

    expect(result).toMatchObject({ lowestEverCents: 624, outOfDate: false });
    expect(result.deals).toContainEqual(
      expect.objectContaining({ shop: "Steam", priceCents: 2499, regularPriceCents: 2499 }),
    );
    const prices = result.deals?.map((deal) => deal.priceCents) ?? [];
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
  });

  it("keeps the stored prices for a week instead of asking the provider again", async () => {
    const mediaId = await addGame("1145360");
    await signedIn.availability.gamePrices({ mediaId });
    await db.delete(gameDeals);

    expect(await signedIn.availability.gamePrices({ mediaId })).toMatchObject({
      deals: [],
      lowestEverCents: 624,
    });

    await db
      .update(availabilityChecks)
      .set({ checkedAt: new Date(Date.now() - 8 * DAY_MS) })
      .where(eq(availabilityChecks.mediaId, mediaId));
    const refreshed = await signedIn.availability.gamePrices({ mediaId });
    expect(refreshed.deals?.length).toBeGreaterThan(0);
  });

  it("has no prices for a game that is not on Steam or that the provider does not know", async () => {
    const notOnSteam = await addGame(null);
    const unknown = await addGame("999999999");

    for (const mediaId of [notOnSteam, unknown]) {
      expect(await signedIn.availability.gamePrices({ mediaId })).toMatchObject({
        deals: [],
        lowestEverCents: null,
      });
    }
  });

  it("says whether a game is on Steam, so a page can tell no listing from no prices", async () => {
    const notOnSteam = await addGame(null);
    const unknown = await addGame("999999999");
    const known = await addGame("1145360");

    expect(await signedIn.availability.gamePrices({ mediaId: notOnSteam })).toMatchObject({
      onSteam: false,
    });
    expect(await signedIn.availability.gamePrices({ mediaId: unknown })).toMatchObject({
      onSteam: true,
    });
    expect(await signedIn.availability.gamePrices({ mediaId: known })).toMatchObject({
      onSteam: true,
    });
  });

  it("says the prices are unknown when the provider cannot be reached and nothing is stored", async () => {
    // No response is recorded for this Steam id, so the request fails like an outage would.
    const mediaId = await addGame("424242");

    expect(await signedIn.availability.gamePrices({ mediaId })).toEqual({ deals: null });
  });

  it("has nothing for a title that is not a game", async () => {
    const movieId = await addTitle({
      type: "movie",
      title: "The Matrix",
      provider: "tmdb",
      providerId: "603",
    });

    await expect(signedIn.availability.gamePrices({ mediaId: movieId })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });
});
