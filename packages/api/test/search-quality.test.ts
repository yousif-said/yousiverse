import { db } from "@yousiverse/db";
import { media, users } from "@yousiverse/db/schema";
import * as igdb from "@yousiverse/integrations/igdb";
import * as tmdb from "@yousiverse/integrations/tmdb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { forgetSearches } from "../src/catalog/search";
import { signedIn as caller } from "./helpers";

beforeEach(async () => {
  await db.delete(media);
  await db.delete(users);
  forgetSearches();
});

afterEach(() => {
  vi.restoreAllMocks();
});

type Medium = "movie" | "tv" | "game" | "book";

/** The first few names a search of one medium gives, as a person would read them. */
async function firstNames(query: string, type: Medium): Promise<string[]> {
  const { results, unavailable } = await caller.catalog.search({ query, types: [type] });
  expect(unavailable).toEqual([]);
  return results.slice(0, 5).map((result) => result.title);
}

/**
 * Searches as people really type them, each answered from what the provider said when it was
 * recorded. Every one of these found the wrong title, or none, before search was made to
 * forgive them.
 */
describe("what a search should find", () => {
  it.each<[string, Medium, string]>([
    // Two words run together, which TMDB itself finds nothing for.
    ["daddy daycare", "movie", "Daddy Day Care"],
    ["spiderman", "movie", "Spider-Man"],
    ["eldenring", "game", "Elden Ring"],
    // A slip of the keys.
    ["intersteller", "movie", "Interstellar"],
    ["harry poter", "movie", "Harry Potter and the Philosopher's Stone"],
    ["harry poter", "book", "Harry Potter and the Philosopher's Stone"],
    // Filed by Open Library under a name in another script.
    ["kafka on the shore", "book", "Kafka on the Shore"],
    ["crime and punishment", "book", "Crime and Punishment"],
    // And the plain ones still come first.
    ["hades", "game", "Hades"],
    ["severance", "tv", "Severance"],
    ["piranesi", "book", "Piranesi"],
  ])("%s, among %s results, leads with %s", async (query, type, expected) => {
    expect((await firstNames(query, type))[0]).toBe(expected);
  });

  it("credits a book filed in another script to its author as English readers know them", async () => {
    const { results } = await caller.catalog.search({ query: "kafka on the shore" });

    expect(results[0]).toMatchObject({
      type: "book",
      title: "Kafka on the Shore",
      authors: ["Haruki Murakami"],
    });
    const crime = await caller.catalog.search({ query: "crime and punishment", types: ["book"] });
    expect(crime.results[0]?.authors?.[0]).toMatch(/^Fyodor Dosto(y)?evsky$/);
  });

  it("lists a book once however many times Open Library does", async () => {
    const { results } = await caller.catalog.search({
      query: "crime and punishment",
      types: ["book"],
    });
    const byNameAndAuthor = results.map((book) => `${book.title} by ${book.authors?.[0]}`);

    expect(new Set(byNameAndAuthor).size).toBe(byNameAndAuthor.length);
  });

  it("asks a provider again only when it found nothing close", async () => {
    const searchMovies = vi.spyOn(tmdb, "search");
    const searchGameNames = vi.spyOn(igdb, "searchNames");

    await caller.catalog.search({ query: "severance" });
    await caller.catalog.search({ query: "lana wachowski", types: ["movie"] });
    expect(searchMovies).not.toHaveBeenCalled();
    expect(searchGameNames).not.toHaveBeenCalled();

    await caller.catalog.search({ query: "eldenring", types: ["game"] });
    expect(searchGameNames).toHaveBeenCalledTimes(1);
    // The answer is kept, like any other.
    await caller.catalog.search({ query: "eldenring", types: ["game"] });
    expect(searchGameNames).toHaveBeenCalledTimes(1);
  });

  it("gives what the first search found when the second try fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(igdb, "searchNames").mockRejectedValue(new Error("down"));

    const { unavailable } = await caller.catalog.search({ query: "eldenring", types: ["game"] });

    expect(unavailable).toEqual([]);
  });

  it("finds a title the app already holds whatever the slip, without a provider finding it", async () => {
    // IGDB finds nothing for "the wicher 3", whole or cut short.
    expect(await firstNames("the wicher 3", "game")).not.toContain("The Witcher 3: Wild Hunt");

    await db.insert(media).values([
      { type: "game", provider: "igdb", providerId: "1942", title: "The Witcher 3: Wild Hunt" },
      { type: "tv", provider: "tmdb", providerId: "71912", title: "The Witcher" },
    ]);

    // Among every medium too, where TMDB offers The Wicker Man.
    const everything = await caller.catalog.search({ query: "the wicher 3" });
    expect(everything.results[0]?.title).toBe("The Witcher 3: Wild Hunt");
    const { results } = await caller.catalog.search({ query: "the wicher 3", types: ["game"] });
    expect(results[0]).toMatchObject({
      type: "game",
      providerId: "1942",
      title: "The Witcher 3: Wild Hunt",
    });
    // A stored title of another medium is not offered to a search of games.
    expect(results.every((result) => result.type === "game")).toBe(true);
  });

  it("guesses nothing from a text too short to be a name", async () => {
    const searchMovies = vi.spyOn(tmdb, "search");

    await caller.catalog.search({ query: "zz", types: ["movie"] }).catch(() => {});

    expect(searchMovies).not.toHaveBeenCalled();
  });
});
