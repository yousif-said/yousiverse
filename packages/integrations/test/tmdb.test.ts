import { afterEach, describe, expect, it, vi } from "vitest";
import { ProviderError } from "../src/errors";
import {
  findByImdbId,
  findMovie,
  getMovie,
  getPerson,
  getTvShow,
  search,
  searchAll,
  usReleaseDate,
} from "../src/tmdb";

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
      popularity: expect.any(Number),
      otherNames: [],
    });
  });

  it("returns nothing when no title matches", async () => {
    expect(await search("zzzzqqqqxxxx")).toEqual([]);
  });
});

describe("tmdb.searchAll and getPerson", () => {
  it("finds the people who match as well as the titles, from the one request", async () => {
    const { titles, people } = await searchAll("lana wachowski");

    expect(people[0]).toEqual({
      id: "9340",
      name: "Lana Wachowski",
      knownFor: "Directing",
      photoUrl: expect.stringMatching(/^https:\/\/image\.tmdb\.org\/t\/p\/w185\/.+/),
      titles: expect.arrayContaining(["The Matrix"]),
    });
    expect(titles.every(({ type }) => type === "movie" || type === "tv")).toBe(true);
  });

  it("lists what a person made, what they are known for first, with what they did on each", async () => {
    const person = await getPerson("9340");

    expect(person).toMatchObject({ name: "Lana Wachowski", knownFor: "Directing" });
    const matrix = person.credits.find((credit) => credit.providerId === "603");
    expect(matrix).toMatchObject({ type: "movie", title: "The Matrix", releaseYear: 1999 });
    expect(matrix?.roles).toContain("Director");
    // A director's page opens on what they directed.
    expect(person.credits[0]?.roles).toContain("Director");
    // Each title once, however many jobs they had on it.
    const keys = person.credits.map((credit) => `${credit.type}:${credit.providerId}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(person.credits.flatMap((credit) => credit.roles).join(" ")).not.toMatch(/as Self/i);
  });

  it("answers not found for a person TMDB does not know, and refuses an id that is not one", async () => {
    await expect(getPerson("999999999")).rejects.toMatchObject({ kind: "not_found" });
    await expect(getPerson("../movie/603")).rejects.toThrow("Not a TMDB person id");
  });
});

const JOB_ORDER = ["creator", "director", "writer", "producer", "cast", "author"];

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

  it("names who made it: directors, writers, a few producers, then the leading cast", async () => {
    const { makers } = await getMovie("603");
    const named = (job: string) => makers.filter((maker) => maker.job === job);

    expect(named("director").map((maker) => maker.name)).toEqual([
      "Lana Wachowski",
      "Lilly Wachowski",
    ]);
    // Credited for the screenplay and the story alike, a writer is still named once.
    expect(named("writer").map((maker) => maker.name)).toEqual([
      "Lana Wachowski",
      "Lilly Wachowski",
    ]);
    expect(named("producer").length).toBeLessThanOrEqual(3);
    expect(named("cast")).toHaveLength(12);
    expect(named("cast")[0]).toMatchObject({
      id: "6384",
      name: "Keanu Reeves",
      character: "Neo",
      knownFor: "Acting",
      photoUrl: expect.stringContaining("/w185/"),
    });
    expect(makers.map((maker) => maker.job)).toEqual(
      [...makers.map((maker) => maker.job)].sort(
        (a, b) => JOB_ORDER.indexOf(a) - JOB_ORDER.indexOf(b),
      ),
    );
  });

  it("reports an unknown movie as not found", async () => {
    const error = await getMovie("999999999").catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ProviderError);
    expect(error).toMatchObject({ provider: "tmdb", kind: "not_found" });
  });
});

describe("tmdb.usReleaseDate", () => {
  const release = (date: string, type: number) => ({
    release_date: `${date}T00:00:00.000Z`,
    type,
  });
  const releases = (country: string, ...dates: ReturnType<typeof release>[]) => ({
    results: [{ iso_3166_1: country, release_dates: dates }],
  });

  it("takes the earliest US theatrical release over a premiere and the date anywhere", () => {
    // Dune: Part Three: out first elsewhere on the 15th, premiered in Hollywood on the 2nd.
    const dune = releases("US", release("2026-12-02", 1), release("2026-12-18", 3));
    expect(usReleaseDate("2026-12-15", dune)).toBe("2026-12-18");
  });

  it("ignores a later re-release", () => {
    const matrix = releases("US", release("2024-03-20", 3), release("1999-03-31", 3));
    expect(usReleaseDate("1999-03-31", matrix)).toBe("1999-03-31");
  });

  it("falls back to a limited release, then any US release, then the date anywhere", () => {
    expect(
      usReleaseDate(
        "2025-01-01",
        releases("US", release("2025-03-01", 4), release("2025-02-01", 2)),
      ),
    ).toBe("2025-02-01");
    expect(usReleaseDate("2025-01-01", releases("US", release("2025-03-01", 4)))).toBe(
      "2025-03-01",
    );
    expect(usReleaseDate("2025-01-01", releases("GB", release("2025-02-01", 3)))).toBe(
      "2025-01-01",
    );
    expect(usReleaseDate(null, { results: [] })).toBeNull();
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

  it("names whoever created it, then its cast, from the same request", async () => {
    const { makers } = await getTvShow("95396");

    expect(makers[0]).toMatchObject({ job: "creator", name: "Dan Erickson" });
    expect(makers.filter((maker) => maker.job === "cast").map((maker) => maker.name)).toContain(
      "Adam Scott",
    );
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
