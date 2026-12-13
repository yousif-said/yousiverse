import { describe, expect, it } from "vitest";
import { ProviderError } from "../src/errors";
import { getGame, search, usReleaseDate } from "../src/igdb";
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
      otherNames: expect.any(Array),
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

describe("igdb.usReleaseDate", () => {
  /** Midnight UTC of a day, as IGDB gives dates. */
  const day = (date: string) => Date.parse(`${date}T00:00:00Z`) / 1000;
  const release = (date: string, region: string, status = "Full Release") => ({
    date: day(date),
    release_region: { region },
    status: { name: status },
  });

  it("reads the day in UTC, whatever the server's time zone", () => {
    expect(usReleaseDate(day("2020-09-17"), [])).toBe("2020-09-17");
  });

  it("takes the earliest full release in North America or worldwide", () => {
    // Persona 5: out in Japan in 2016, in the US in 2017.
    const persona = [
      release("2016-09-15", "japan"),
      release("2017-04-04", "north_america"),
      release("2017-04-20", "worldwide"),
    ];
    expect(usReleaseDate(day("2016-09-15"), persona)).toBe("2017-04-04");
  });

  it("does not count early access", () => {
    const hadesTwo = [
      release("2024-05-06", "worldwide", "Early Access"),
      release("2025-09-25", "worldwide"),
    ];
    expect(usReleaseDate(day("2025-09-25"), hadesTwo)).toBe("2025-09-25");
  });

  it("falls back to the first release anywhere, or nothing", () => {
    expect(usReleaseDate(day("2016-09-15"), [release("2016-09-15", "japan")])).toBe("2016-09-15");
    expect(usReleaseDate(undefined, [])).toBeNull();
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
