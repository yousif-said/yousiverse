import { describe, expect, it } from "vitest";
import { ProviderError } from "../src/errors";
import { findTitleIds, getStreamingOffers, getStreamingServices } from "../src/watchmode";

describe("watchmode.getStreamingOffers", () => {
  it("lists each service once per kind, at its lowest price", async () => {
    const offers = await getStreamingOffers("movie", "603");

    const keys = offers.map((offer) => `${offer.serviceId}:${offer.kind}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(offers).toContainEqual({
      serviceId: 24,
      serviceName: "Amazon",
      kind: "rent",
      priceCents: 499,
      url: expect.stringMatching(/^https:\/\//),
    });
    expect(offers).toContainEqual(
      expect.objectContaining({ serviceName: "Pluto TV", kind: "free", priceCents: null }),
    );
  });

  it("asks by Watchmode's own number when it is known", async () => {
    expect(await getStreamingOffers("movie", "603", 1406847)).toEqual(
      await getStreamingOffers("movie", "603"),
    );
  });

  it("finds a TV show by its TMDB id", async () => {
    expect(await getStreamingOffers("tv", "95396")).toContainEqual(
      expect.objectContaining({ serviceName: "AppleTV+", kind: "subscription", priceCents: null }),
    );
  });

  it("reports a title it does not know as not found", async () => {
    const error = await getStreamingOffers("movie", "999999999").catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ProviderError);
    expect(error).toMatchObject({ provider: "watchmode", kind: "not_found" });
  });
});

describe("watchmode.findTitleIds", () => {
  it("tells a movie from a show with the same TMDB number, and leaves out what is not listed", async () => {
    const found = await findTitleIds([
      { type: "movie", tmdbId: "603" },
      { type: "tv", tmdbId: "1396" },
      { type: "movie", tmdbId: "999999999" },
    ]);
    expect([...found]).toEqual([
      ["movie:603", 1406847],
      ["tv:1396", 3173903],
    ]);
  });
});

describe("watchmode.getStreamingServices", () => {
  it("lists services with their logos and whether they are subscriptions", async () => {
    const services = await getStreamingServices();

    expect(services).toContainEqual({
      id: 203,
      name: "Netflix",
      logoUrl: expect.stringMatching(/^https:\/\/cdn\.watchmode\.com\/.+\.png$/),
      subscription: true,
    });
    expect(services.find((service) => service.name === "Pluto TV")).toMatchObject({
      subscription: false,
    });
  });
});
