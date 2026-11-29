import { afterEach, describe, expect, it, vi } from "vitest";
import { ProviderError } from "../src/errors";
import { findByImdbId, findMovie, getMovie, getTvShow, search } from "../src/tmdb";

describe("tmdb.search", () => {
  it("returns movies and shows, without people", async () => {
    const results = await search("severance");

    expect(results.length).toBeGreaterThan(0);
    expect(results.every(({ type }) => type === "movie" || type === "tv")).toBe(true);
    expect(results).toContainEqual({
      type: "tv",
      providerId: "95396",
      title: "Severance",
      releaseYear: 2022,
      posterUrl: expect.stringMatching(/^https:\/\/image\.tmdb\.org\/t\/p\/w342\/.+/),
      backdropUrl: expect.stringMatching(/^https:\/\/image\.tmdb\.org\/t\/p\/w1280\/.+/),
    });
  });

  it("returns nothing when no title matches", async () => {
    expect(await search("zzzzqqqqxxxx")).toEqual([]);
  });
});

describe("tmdb.getMovie", () => {
  it("normalizes a movie", async () => {
    expect(await getMovie("603")).toMatchObject({
      providerId: "603",
      title: "The Matrix",
      releaseDate: "1999-03-31",
      releaseYear: 1999,
      runtimeMinutes: 136,
      genres: expect.arrayContaining(["Science Fiction"]),
      posterUrl: expect.stringContaining("/w500/"),
    });
  });

  it("reports an unknown movie as not found", async () => {
    const error = await getMovie("999999999").catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ProviderError);
    expect(error).toMatchObject({ provider: "tmdb", kind: "not_found" });
  });
});

describe("tmdb.getTvShow", () => {
  it("includes every season with its episodes", async () => {
    const show = await getTvShow("95396");

    expect(show).toMatchObject({ providerId: "95396", title: "Severance", releaseYear: 2022 });
    expect(show.seasons.map((season) => season.seasonNumber)).toEqual([0, 1, 2, 3]);

    const firstSeason = show.seasons.find((season) => season.seasonNumber === 1);
    expect(firstSeason?.episodes).toHaveLength(9);
    expect(firstSeason?.episodes[0]).toMatchObject({
      episodeNumber: 1,
      name: "Good News About Hell",
      airDate: "2022-02-17",
    });
  });
});

describe("tmdb.findMovie", () => {
  it("finds a film by its title and year", async () => {
    expect(await findMovie("The Matrix", 1999)).toEqual({
      type: "movie",
      providerId: "603",
      title: "The Matrix",
      releaseYear: 1999,
      posterUrl: expect.stringContaining("/w342/"),
      backdropUrl: expect.stringContaining("/w1280/"),
    });
  });

  describe("with answers made up for the test", () => {
    const film = (id: number, title: string) => ({
      id,
      title,
      release_date: "2001-01-01",
      poster_path: null,
      backdrop_path: null,
    });
    const answerWith = (...results: ReturnType<typeof film>[]) => {
      vi.stubEnv("PROVIDER_FIXTURES", "false");
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => Response.json({ results })),
      );
    };

    afterEach(() => {
      vi.unstubAllEnvs();
      vi.unstubAllGlobals();
    });

    it("accepts the one exact title when the year is unknown, whatever its capitals", async () => {
      answerWith(film(1, "Solaris"), film(2, "Solaris Rising"));

      expect(await findMovie("solaris", null)).toMatchObject({ providerId: "1" });
    });

    it("matches neither of two films with the same title, whichever comes first", async () => {
      answerWith(film(1, "Solaris"), film(2, "Solaris"));
      expect(await findMovie("Solaris", null)).toBeNull();

      answerWith(film(2, "Solaris"), film(1, "Solaris"));
      expect(await findMovie("Solaris", null)).toBeNull();
    });

    it("does not pick between two films of one year that differ only by a subtitle", async () => {
      answerWith(film(1, "Solaris: Part One"), film(2, "Solaris: Part Two"));

      expect(await findMovie("Solaris", 2001)).toBeNull();
    });
  });

  it("finds nothing rather than guess", async () => {
    expect(await findMovie("Zzzzqqqqxxxx", 1999)).toBeNull();
  });
});

describe("tmdb.findByImdbId", () => {
  it("finds a movie or a TV show by its IMDb id", async () => {
    expect(await findByImdbId("tt0133093")).toMatchObject({ type: "movie", providerId: "603" });
    expect(await findByImdbId("tt11280740")).toMatchObject({
      type: "tv",
      providerId: "95396",
      title: "Severance",
      backdropUrl: expect.stringContaining("/w1280/"),
    });
  });

  it("finds nothing for an id nobody has, or text that is not an IMDb id", async () => {
    expect(await findByImdbId("tt99999999")).toBeNull();
    expect(await findByImdbId("603")).toBeNull();
  });
});
