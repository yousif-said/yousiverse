import { describe, expect, it } from "vitest";
import { SHELVES_RECORDED_ON as today } from "../src/fixtures/recorded";
import * as igdb from "../src/igdb";
import * as openLibrary from "../src/open-library";
import * as tmdb from "../src/tmdb";
import { genreId, genreNames } from "../src/tmdb/genres";

const now = new Date(`${today}T12:00:00Z`);

describe("tmdb.getShelf", () => {
  it("lists what is trending, each title with its genres by name", async () => {
    const movies = await tmdb.getShelf("movie", "trending", { today });

    expect(movies.length).toBeGreaterThan(10);
    expect(movies[0]).toMatchObject({
      type: "movie",
      providerId: expect.stringMatching(/^\d+$/),
      posterUrl: expect.stringContaining("image.tmdb.org"),
      genres: expect.arrayContaining([expect.any(String)]),
    });
    expect((await tmdb.getShelf("tv", "trending", { today })).every((s) => s.type === "tv")).toBe(
      true,
    );
  });

  it("counts new and coming soon from the day it is given", async () => {
    const fresh = await tmdb.getShelf("movie", "new", { today });
    const coming = await tmdb.getShelf("movie", "soon", { today });

    expect(fresh.length).toBeGreaterThan(0);
    expect(fresh.every((movie) => (movie.releaseDate ?? "") <= today)).toBe(true);
    expect(coming.length).toBeGreaterThan(0);
    expect(coming.every((movie) => (movie.releaseDate ?? "") > today)).toBe(true);
  });

  it("narrows a shelf to one genre, and has none for a genre TMDB does not have", async () => {
    const acclaimed = await tmdb.getShelf("movie", "acclaimed", {
      today,
      genre: "Science Fiction",
    });

    expect(acclaimed.length).toBeGreaterThan(5);
    expect(acclaimed.every((movie) => movie.genres?.includes("Science Fiction"))).toBe(true);
    expect(await tmdb.getShelf("movie", "acclaimed", { today, genre: "Shooter" })).toEqual([]);
  });

  it("knows TMDB's genres by number, movies and shows apart", () => {
    expect(genreNames("movie", [878, 12, 123456])).toEqual(["Science Fiction", "Adventure"]);
    expect(genreNames("tv", [10765])).toEqual(["Sci-Fi & Fantasy"]);
    expect(genreId("tv", "Sci-Fi & Fantasy")).toBe(10765);
    expect(genreId("tv", "Science Fiction")).toBeUndefined();
  });
});

describe("igdb.getShelf", () => {
  it("lists the games most visited now, in the ranking's order", async () => {
    const games = await igdb.getShelf("trending", { now });

    expect(games.length).toBeGreaterThan(5);
    expect(games[0]).toMatchObject({ type: "game", genres: expect.any(Array) });
  });

  it("lists what is coming with its date, and the best rated of a genre", async () => {
    const coming = await igdb.getShelf("soon", { now });
    const shooters = await igdb.getShelf("acclaimed", { now, genre: "Shooter" });

    expect(coming.every((game) => (game.releaseDate ?? "") > today)).toBe(true);
    expect(shooters.length).toBeGreaterThan(3);
    expect(shooters.every((game) => game.genres?.includes("Shooter"))).toBe(true);
  });
});

describe("openLibrary.getShelf", () => {
  it("lists what readers are picking up, the new, and the best rated", async () => {
    for (const kind of ["trending", "new", "acclaimed"] as const) {
      const books = await openLibrary.getShelf(kind, { today });
      expect(books.length, kind).toBeGreaterThan(5);
      expect(books[0], kind).toMatchObject({
        type: "book",
        providerId: expect.stringMatching(/^OL\d+W$/),
      });
    }
  });

  it("marks a shelf of one subject with it", async () => {
    const books = await openLibrary.getShelf("trending", { today, subject: "science fiction" });

    expect(books.length).toBeGreaterThan(5);
    expect(books.every((book) => book.genres?.includes("science fiction"))).toBe(true);
  });
});
