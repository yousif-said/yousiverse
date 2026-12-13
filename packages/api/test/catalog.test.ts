import { db } from "@yousiverse/db";
import { episodes, games, media, seasons, users } from "@yousiverse/db/schema";
import * as artwork from "@yousiverse/integrations/artwork";
import { ProviderError } from "@yousiverse/integrations/errors";
import * as igdb from "@yousiverse/integrations/igdb";
import * as tmdb from "@yousiverse/integrations/tmdb";
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ensureImported } from "../src/catalog/import";
import { forgetSearches } from "../src/catalog/search";
import { anonymous, signedIn, signedInAs } from "./helpers";

const caller = signedIn;

const MATRIX = "603";
const SEVERANCE = "95396";
const HADES = "113112";
const PIRANESI = "OL20893680W";
const EIGHT_DAYS_MS = 8 * 24 * 60 * 60 * 1000;

beforeEach(async () => {
  await db.delete(media);
  await db.delete(users);
  forgetSearches();
});

afterEach(() => {
  vi.restoreAllMocks();
});

/** A stand-in for Next's `after`: keeps the work so a test can run it when it chooses. */
function collectingLater() {
  const tasks: (() => Promise<void>)[] = [];
  return { tasks, later: (task: () => Promise<void>) => void tasks.push(task) };
}

describe("catalog.search", () => {
  it("returns matching movies and shows", async () => {
    const { results, unavailable } = await caller.catalog.search({ query: "severance" });

    expect(unavailable).toEqual([]);
    // A show is drawn as a screen, so it comes with a wide image as well as its poster.
    expect(results).toContainEqual({
      type: "tv",
      providerId: SEVERANCE,
      title: "Severance",
      releaseYear: 2022,
      posterUrl: expect.stringContaining("/w342/"),
      backdropUrl: expect.stringContaining("/w1280/"),
      popularity: expect.any(Number),
      // How well it answers the search, so answers that arrive apart can be put in one order.
      score: expect.any(Number),
      status: null,
    });
  });

  it("mixes games in with movies and shows", async () => {
    const { results } = await caller.catalog.search({ query: "hades" });

    expect(results).toContainEqual(
      expect.objectContaining({ type: "game", providerId: HADES, title: "Hades" }),
    );
    // The media take turns, so no medium's matches are buried under another's.
    expect(new Set(results.slice(0, 3).map((result) => result.type)).has("game")).toBe(true);
  });

  it("puts the closest name first, and the best known among namesakes", async () => {
    const { results } = await caller.catalog.search({ query: "hades", types: ["game"] });

    // IGDB itself lists an unknown game called "Hades" before the one everybody means.
    expect(results[0]).toMatchObject({ providerId: HADES, title: "Hades" });
    // Its well-known sequel comes before the namesakes nobody has heard of.
    expect(results[1]?.title).toBe("Hades II");
    expect(results[2]?.title).toBe("Hades");
    const scores = results.map((result) => result.score);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));

    const shows = await caller.catalog.search({ query: "severance", types: ["tv"] });
    expect(shows.results[0]).toMatchObject({ providerId: SEVERANCE });
  });

  it("names the people a search may have been about, with the titles", async () => {
    const found = await caller.catalog.search({ query: "lana wachowski" });

    expect(found.creators.people[0]).toMatchObject({
      id: "9340",
      name: "Lana Wachowski",
      knownFor: "Directing",
    });
    // People make films and shows, so a search of games or books alone names none.
    const games = await caller.catalog.search({ query: "lana wachowski", types: ["game"] });
    expect(games.creators.people).toEqual([]);

    const books = await caller.catalog.search({ query: "piranesi", types: ["book"] });
    expect(books.creators.authors).not.toContain("Susanna Clarke");
    expect(
      books.creators.authors.every((author) => author.toLowerCase().includes("piranesi")),
    ).toBe(true);
  });

  it("asks a provider once for the same search, and again after it fails", async () => {
    const searchAll = vi.spyOn(tmdb, "searchAll");

    // Movies and shows are two questions to the site and one to TMDB.
    await caller.catalog.search({ query: "severance", types: ["movie"] });
    await caller.catalog.search({ query: "severance", types: ["tv"] });
    expect(searchAll).toHaveBeenCalledTimes(1);

    forgetSearches();
    vi.spyOn(console, "error").mockImplementation(() => {});
    searchAll.mockRejectedValueOnce(new ProviderError("tmdb", "unavailable", "down"));
    expect(
      (await caller.catalog.search({ query: "severance", types: ["tv"] })).unavailable,
    ).toEqual(["tv"]);
    searchAll.mockRestore();
    const again = await caller.catalog.search({ query: "severance", types: ["tv"] });
    expect(again.unavailable).toEqual([]);
    expect(again.results.length).toBeGreaterThan(0);
  });

  it("includes books", async () => {
    const { results } = await caller.catalog.search({ query: "piranesi" });

    expect(results).toContainEqual(
      expect.objectContaining({
        type: "book",
        providerId: PIRANESI,
        title: "Piranesi",
        authors: ["Susanna Clarke"],
        backdropUrl: null,
      }),
    );
  });

  it("marks what is already in the signed-in person's library, and nobody else's", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    const { id: mediaId } = await ada.caller.media.game({ providerId: HADES });
    // A movie that happens to share the game's provider id is a different title.
    const [sameId] = await db
      .insert(media)
      .values({ type: "movie", title: "Same id", provider: "tmdb", providerId: HADES })
      .returning({ id: media.id });
    await ada.caller.library.save({ mediaId, status: "in_progress" });
    await grace.caller.library.save({ mediaId: sameId?.id ?? "", status: "finished", rating: 30 });

    const statusOfHades = async (searcher: typeof caller) => {
      const { results } = await searcher.catalog.search({ query: "hades" });
      return results.find((result) => result.type === "game" && result.providerId === HADES)
        ?.status;
    };

    expect(await statusOfHades(ada.caller)).toBe("in_progress");
    expect(await statusOfHades(grace.caller)).toBeNull();
    expect(await statusOfHades(caller)).toBeNull();
    const { results } = await ada.caller.catalog.search({ query: "hades" });
    expect(results.filter((result) => result.status !== null)).toHaveLength(1);
  });

  it("still returns other results when one provider fails, and says what is missing", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(tmdb, "searchAll").mockRejectedValue(new ProviderError("tmdb", "unavailable", "down"));

    const { results, unavailable } = await caller.catalog.search({ query: "hades" });

    expect(unavailable).toEqual(["movie", "tv"]);
    expect(results.length).toBeGreaterThan(0);
    expect(results.some((result) => result.type === "game")).toBe(true);
    expect(results.some((result) => result.type === "movie" || result.type === "tv")).toBe(false);
  });

  it("searches only the requested media types", async () => {
    const searchGames = vi.spyOn(igdb, "search");

    const { results } = await caller.catalog.search({ query: "severance", types: ["tv"] });

    expect(results.length).toBeGreaterThan(0);
    expect(results.every((result) => result.type === "tv")).toBe(true);
    expect(searchGames).not.toHaveBeenCalled();
  });

  it("reports only requested media types as unavailable", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(tmdb, "searchAll").mockRejectedValue(new ProviderError("tmdb", "unavailable", "down"));

    expect(await caller.catalog.search({ query: "severance", types: ["movie"] })).toEqual({
      results: [],
      unavailable: ["movie"],
      creators: { people: [], authors: [] },
    });
  });

  it("rejects a blank query", async () => {
    await expect(caller.catalog.search({ query: "   " })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
  });
});

describe("catalog.person and catalog.author", () => {
  it("lists what a person made, with the viewer's own status on each", async () => {
    const ada = await signedInAs("Ada");
    const { id } = await ada.caller.media.movie({ providerId: MATRIX });
    await ada.caller.library.save({ mediaId: id, status: "want" });

    const person = await ada.caller.catalog.person({ id: "9340" });

    expect(person).toMatchObject({ name: "Lana Wachowski", knownFor: "Directing" });
    expect(person.credits.find((credit) => credit.providerId === MATRIX)).toMatchObject({
      title: "The Matrix",
      status: "want",
    });
    expect(person.credits.filter((credit) => credit.status !== null)).toHaveLength(1);
    // Looking at what someone made stores none of it.
    expect(await db.$count(media)).toBe(1);
  });

  it("answers NOT_FOUND for nobody, and refuses an id that is not one", async () => {
    await expect(caller.catalog.person({ id: "999999999" })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(caller.catalog.person({ id: "9340/../603" })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
  });

  it("lists an author's books", async () => {
    const author = await caller.catalog.author({ name: "Susanna Clarke" });

    expect(author.name).toBe("Susanna Clarke");
    expect(author.books).toContainEqual(
      expect.objectContaining({ type: "book", providerId: PIRANESI, status: null }),
    );
    expect(await caller.catalog.author({ name: "Zzzzqqqqxxxx Nobody" })).toMatchObject({
      books: [],
    });
  });
});

describe("signed out", () => {
  it("opens no title, stored or not, and stores nothing", async () => {
    await caller.media.movie({ providerId: MATRIX });
    const getTvShow = vi.spyOn(tmdb, "getTvShow");

    await expect(anonymous.media.movie({ providerId: MATRIX })).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    await expect(anonymous.media.tvShow({ providerId: SEVERANCE })).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    await expect(anonymous.catalog.search({ query: "matrix" })).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    expect(getTvShow).not.toHaveBeenCalled();
    expect(await db.$count(media)).toBe(1);
  });

  it("previews a stored title for a shared link, without asking the provider", async () => {
    await caller.media.movie({ providerId: MATRIX });
    const getMovie = vi.spyOn(tmdb, "getMovie");

    const preview = await anonymous.catalog.preview({ type: "movie", providerId: MATRIX });

    expect(preview).toEqual({
      title: "The Matrix",
      overview: expect.any(String),
      posterUrl: expect.any(String),
      backdropUrl: expect.any(String),
    });
    expect(getMovie).not.toHaveBeenCalled();
  });

  it("previews nothing for a title nobody has opened, and stores nothing", async () => {
    expect(await anonymous.catalog.preview({ type: "tv", providerId: SEVERANCE })).toBeNull();
    // The right id under the wrong medium is a different address, so it matches nothing.
    await caller.media.movie({ providerId: MATRIX });
    expect(await anonymous.catalog.preview({ type: "tv", providerId: MATRIX })).toBeNull();
    expect(await db.$count(media)).toBe(1);
  });
});

describe("media.movie", () => {
  it("imports a movie the first time it is opened and stores it", async () => {
    const movie = await caller.media.movie({ providerId: MATRIX });

    expect(movie).toMatchObject({ title: "The Matrix", releaseYear: 1999, runtimeMinutes: 136 });
    const stored = await db.select().from(media);
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({ type: "movie", provider: "tmdb", providerId: MATRIX });
  });

  it("serves the stored copy without asking the provider again", async () => {
    await caller.media.movie({ providerId: MATRIX });
    const getMovie = vi.spyOn(tmdb, "getMovie");

    await caller.media.movie({ providerId: MATRIX });

    expect(getMovie).not.toHaveBeenCalled();
    expect(await db.$count(media)).toBe(1);
  });

  it("refreshes a stored copy older than a week", async () => {
    await caller.media.movie({ providerId: MATRIX });
    await db
      .update(media)
      .set({ title: "Old title", syncedAt: new Date(Date.now() - EIGHT_DAYS_MS) });

    expect(await caller.media.movie({ providerId: MATRIX })).toMatchObject({
      title: "The Matrix",
    });
  });

  it("serves an out-of-date copy when the provider is down", async () => {
    await caller.media.movie({ providerId: MATRIX });
    await db.update(media).set({ syncedAt: new Date(Date.now() - EIGHT_DAYS_MS) });
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(tmdb, "getMovie").mockRejectedValue(new ProviderError("tmdb", "unavailable", "down"));

    expect(await caller.media.movie({ providerId: MATRIX })).toMatchObject({
      title: "The Matrix",
    });
  });

  it("does nothing more when the stored copy is fresh and its poster measured", async () => {
    await caller.media.movie({ providerId: MATRIX });
    await db.update(media).set({ artHue: 200 });
    const getMovie = vi.spyOn(tmdb, "getMovie");
    const { later, tasks } = collectingLater();

    await ensureImported(db, { type: "movie", providerId: MATRIX }, { later });

    expect(tasks).toHaveLength(0);
    expect(getMovie).not.toHaveBeenCalled();
  });

  it("returns an out-of-date copy at once and refreshes it after, once", async () => {
    const id = await caller.media.movie({ providerId: MATRIX }).then((movie) => movie.id);
    await db
      .update(media)
      .set({ title: "Old title", syncedAt: new Date(Date.now() - EIGHT_DAYS_MS) });
    const getMovie = vi.spyOn(tmdb, "getMovie");
    const { later, tasks } = collectingLater();

    const ref = { type: "movie", providerId: MATRIX } as const;
    expect(await ensureImported(db, ref, { later })).toBe(id);
    expect(await ensureImported(db, ref, { later })).toBe(id);

    expect(getMovie).not.toHaveBeenCalled();
    expect(tasks).toHaveLength(1);
    await Promise.all(tasks.map((task) => task()));
    expect(getMovie).toHaveBeenCalledTimes(1);
    const [stored] = await db.select({ title: media.title }).from(media);
    expect(stored?.title).toBe("The Matrix");
  });

  it("keeps the out-of-date copy when the refresh after fails", async () => {
    await caller.media.movie({ providerId: MATRIX });
    await db.update(media).set({ syncedAt: new Date(Date.now() - EIGHT_DAYS_MS) });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(tmdb, "getMovie").mockRejectedValue(new ProviderError("tmdb", "unavailable", "down"));
    const { later, tasks } = collectingLater();

    await ensureImported(db, { type: "movie", providerId: MATRIX }, { later });
    await Promise.all(tasks.map((task) => task()));

    expect(warn).toHaveBeenCalled();
    expect(await db.$count(media)).toBe(1);
  });

  it("still waits for the provider the first time a title is opened", async () => {
    const { later, tasks } = collectingLater();

    const id = await ensureImported(db, { type: "movie", providerId: MATRIX }, { later });

    const [stored] = await db.select({ id: media.id, title: media.title }).from(media);
    expect(stored).toEqual({ id, title: "The Matrix" });
    expect(tasks).toHaveLength(0);
  });

  it("measures a poster never measured after the response, not before", async () => {
    await caller.media.movie({ providerId: MATRIX });
    const measureArtwork = vi.spyOn(artwork, "measureArtwork");
    const { later, tasks } = collectingLater();

    await ensureImported(db, { type: "movie", providerId: MATRIX }, { later });

    expect(measureArtwork).not.toHaveBeenCalled();
    expect(tasks).toHaveLength(1);
    await Promise.all(tasks.map((task) => task()));
    expect(measureArtwork).toHaveBeenCalledTimes(1);
  });

  it("answers NOT_FOUND for a movie the provider does not have", async () => {
    await expect(caller.media.movie({ providerId: "999999999" })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    expect(await db.$count(media)).toBe(0);
  });

  it("answers SERVICE_UNAVAILABLE when the provider is down and nothing is stored", async () => {
    vi.spyOn(tmdb, "getMovie").mockRejectedValue(new ProviderError("tmdb", "unavailable", "down"));

    await expect(caller.media.movie({ providerId: MATRIX })).rejects.toMatchObject({
      code: "SERVICE_UNAVAILABLE",
    });
  });

  it("rejects an id that is not a provider id", async () => {
    await expect(caller.media.movie({ providerId: "../tv/1" })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
  });
});

describe("media.game", () => {
  it("imports a game the first time it is opened and stores it", async () => {
    const game = await caller.media.game({ providerId: HADES });

    expect(game).toMatchObject({
      title: "Hades",
      releaseYear: 2020,
      developers: ["Supergiant Games"],
    });
    expect(game.platforms).toContain("Nintendo Switch");
    expect(await db.select().from(media)).toMatchObject([
      { type: "game", provider: "igdb", providerId: HADES },
    ]);
    expect(await db.select().from(games)).toMatchObject([{ steamAppId: "1145360" }]);
  });

  it("serves the stored copy without asking the provider again", async () => {
    await caller.media.game({ providerId: HADES });
    const getGame = vi.spyOn(igdb, "getGame");

    await caller.media.game({ providerId: HADES });

    expect(getGame).not.toHaveBeenCalled();
  });

  it("answers NOT_FOUND for a game the provider does not have", async () => {
    await expect(caller.media.game({ providerId: "999999999" })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("keeps a movie and a game with the same provider id apart", async () => {
    await db.insert(media).values({
      type: "movie",
      title: "Same id, different provider",
      provider: "tmdb",
      providerId: HADES,
      syncedAt: new Date(),
    });

    expect(await caller.media.game({ providerId: HADES })).toMatchObject({ title: "Hades" });
    expect(await db.$count(media)).toBe(2);
  });
});

describe("media.book", () => {
  it("imports a book the first time it is opened and stores it", async () => {
    const book = await caller.media.book({ providerId: PIRANESI });

    expect(book).toMatchObject({
      title: "Piranesi",
      authors: ["Susanna Clarke"],
      releaseYear: 2020,
    });
    expect(await db.select().from(media)).toMatchObject([
      { type: "book", provider: "open_library", providerId: PIRANESI },
    ]);
  });

  it("stores a merged work under the id it was merged into", async () => {
    const book = await caller.media.book({ providerId: "OL893415W" });

    expect(book).toMatchObject({ providerId: "OL893414W", title: "Dune" });
    expect(await db.$count(media)).toBe(1);
  });

  it("answers NOT_FOUND for a work the provider does not have", async () => {
    await expect(caller.media.book({ providerId: "OL99999999999W" })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("rejects an id that is not a work id", async () => {
    await expect(caller.media.book({ providerId: "603" })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
  });
});

describe("media.tvShow and media.season", () => {
  it("imports a show with its seasons and episodes", async () => {
    const show = await caller.media.tvShow({ providerId: SEVERANCE });

    expect(show).toMatchObject({ title: "Severance", releaseYear: 2022 });
    expect(
      show.seasons.map(({ seasonNumber, episodeCount }) => [seasonNumber, episodeCount]),
    ).toEqual([
      [0, 1],
      [1, 9],
      [2, 10],
      [3, 0],
    ]);
  });

  it("returns a season's episodes in order", async () => {
    const season = await caller.media.season({ providerId: SEVERANCE, seasonNumber: 1 });

    expect(season).toMatchObject({ name: "Season 1", show: { title: "Severance" } });
    expect(season.episodes.map((episode) => episode.episodeNumber)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9,
    ]);
    expect(season.episodes[0]).toMatchObject({ name: "Good News About Hell" });
  });

  it("keeps the same season and episode records when a show is refreshed", async () => {
    await caller.media.tvShow({ providerId: SEVERANCE });
    const before = await db.select({ id: episodes.id }).from(episodes).orderBy(episodes.id);
    await db.update(seasons).set({ name: "Renamed" }).where(eq(seasons.seasonNumber, 1));
    await db.update(media).set({ syncedAt: new Date(Date.now() - EIGHT_DAYS_MS) });

    const show = await caller.media.tvShow({ providerId: SEVERANCE });

    expect(show.seasons.find((season) => season.seasonNumber === 1)?.name).toBe("Season 1");
    expect(await db.select({ id: episodes.id }).from(episodes).orderBy(episodes.id)).toEqual(
      before,
    );
  });

  it("returns one episode with the season and show it belongs to", async () => {
    const episode = await caller.media.episode({
      providerId: SEVERANCE,
      seasonNumber: 1,
      episodeNumber: 2,
    });

    expect(episode).toMatchObject({
      name: "Half Loop",
      episodeNumber: 2,
      season: { seasonNumber: 1, name: "Season 1" },
      show: { title: "Severance" },
    });
  });

  it("answers NOT_FOUND for an episode the season does not have", async () => {
    await expect(
      caller.media.episode({ providerId: SEVERANCE, seasonNumber: 1, episodeNumber: 99 }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("answers NOT_FOUND for a season the show does not have", async () => {
    await expect(
      caller.media.season({ providerId: SEVERANCE, seasonNumber: 99 }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
