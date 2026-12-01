import { describe, expect, it } from "vitest";
import { ProviderError } from "../src/errors";
import { getGame, search } from "../src/igdb";
import { gameQuery, searchQuery } from "../src/igdb/queries";

describe("igdb.search", () => {
  it("returns games", async () => {
    expect(await search("hades")).toContainEqual({
      type: "game",
      providerId: "113112",
      title: "Hades",
      releaseYear: 2020,
      posterUrl: expect.stringMatching(/^https:\/\/images\.igdb\.com\/.+\/t_cover_big\/.+\.jpg$/),
      backdropUrl: null,
      // How many ratings it has, which is what puts it above a namesake nobody knows.
      popularity: expect.any(Number),
    });
  });

  it("says how well known each game is, so the famous one can be told from its namesakes", async () => {
    const named = (await search("hades")).filter((game) => game.title === "Hades");

    expect(named.length).toBeGreaterThan(1);
    const best = [...named].sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0))[0];
    expect(best?.providerId).toBe("113112");
  });

  it("returns nothing when no title matches", async () => {
    expect(await search("zzzzqqqqxxxx")).toEqual([]);
  });
});

describe("igdb.getGame", () => {
  it("normalizes a game", async () => {
    expect(await getGame("113112")).toMatchObject({
      providerId: "113112",
      title: "Hades",
      releaseDate: "2020-09-17",
      releaseYear: 2020,
      developers: ["Supergiant Games"],
      publishers: expect.arrayContaining(["Supergiant Games"]),
      platforms: expect.arrayContaining(["Nintendo Switch"]),
      genres: expect.arrayContaining(["Indie"]),
      steamAppId: "1145360",
    });
  });

  it("reports an unknown game as not found", async () => {
    const error = await getGame("999999999").catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ProviderError);
    expect(error).toMatchObject({ provider: "igdb", kind: "not_found" });
  });
});

describe("igdb queries", () => {
  it("escapes quotes and backslashes so a search cannot change the query", () => {
    expect(searchQuery('a"; fields *; \\')).toContain('search "a\\"; fields *; \\\\";');
  });

  it("refuses an id that is not a number", () => {
    expect(() => gameQuery("1; fields *")).toThrow();
  });
});
