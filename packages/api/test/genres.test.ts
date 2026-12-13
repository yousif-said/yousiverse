import { db } from "@yousiverse/db";
import { media, users } from "@yousiverse/db/schema";
import { beforeEach, describe, expect, it } from "vitest";
import {
  GENRES,
  genreOfSlug,
  genreSlug,
  genresAmong,
  genresOf,
  holdsGenre,
  mediaWith,
  providerWord,
} from "../src/genres";
import { signedInAs } from "./helpers";

describe("genresOf", () => {
  it("reads each provider's own words as the shared genres", () => {
    expect(genresOf(["Science Fiction", "Adventure"])).toEqual(["Adventure", "Science fiction"]);
    // One TMDB word for shows covers two genres.
    expect(genresOf(["Sci-Fi & Fantasy", "Action & Adventure"])).toEqual([
      "Action",
      "Adventure",
      "Fantasy",
      "Science fiction",
    ]);
    expect(genresOf(["Role-playing (RPG)", "Hack and slash/Beat 'em up", "Indie"])).toEqual([
      "Action",
      "Indie",
      "Role-playing",
    ]);
    expect(genresOf(["hard science-fiction", "Science-fiction", "Labyrinths"])).toEqual([
      "Science fiction",
    ]);
  });

  it("is not fooled by a word inside another", () => {
    expect(genresOf(["Warcraft", "Awards", "Western Europe", "Dramatic irony"])).toEqual([]);
    expect(genresOf(["War & Politics", "Westerns"])).toEqual(["War", "Western"]);
  });
});

describe("genres in addresses and menus", () => {
  it("writes a genre as a slug and reads it back", () => {
    expect(genreSlug("Science fiction")).toBe("science-fiction");
    for (const genre of GENRES) expect(genreOfSlug(genreSlug(genre))).toBe(genre);
    expect(genreOfSlug("no-such-genre")).toBeUndefined();
    expect(genreOfSlug(undefined)).toBeUndefined();
  });

  it("offers only the genres some title has, by name", () => {
    expect(genresAmong([{ genres: ["Indie"] }, { genres: ["Drama", "Mystery"] }])).toEqual([
      "Drama",
      "Indie",
      "Mystery",
    ]);
  });

  it("knows what to ask each provider for, and which media have the genre at all", () => {
    expect(providerWord("Science fiction", "tv")).toBe("Sci-Fi & Fantasy");
    expect(providerWord("Shooter", "movie")).toBeUndefined();
    expect(mediaWith("Shooter")).toEqual(["game"]);
    expect(mediaWith("Horror")).toEqual(["movie", "book"]);
  });
});

describe("holdsGenre", () => {
  beforeEach(async () => {
    await db.delete(media);
  });

  it("finds in the database exactly the titles genresOf would", async () => {
    const titles = [
      { title: "A", genres: ["Sci-Fi & Fantasy", "Drama"] },
      { title: "B", genres: ["hard science-fiction"] },
      { title: "C", genres: ["Warcraft", "Western Europe"] },
      { title: "D", genres: ["War & Politics", "Children's fiction"] },
      { title: "E", genres: [] },
    ];
    await db.insert(media).values(titles.map((title) => ({ ...title, type: "tv" as const })));

    for (const genre of ["Science fiction", "War", "Western", "Family", "Drama"] as const) {
      const found = await db
        .select({ title: media.title })
        .from(media)
        .where(holdsGenre(media.genres, genre))
        .orderBy(media.title);
      expect(
        found.map((row) => row.title),
        genre,
      ).toEqual(titles.filter((t) => genresOf(t.genres).includes(genre)).map((t) => t.title));
    }
  });
});

describe("the genre filter on a library, a profile, a list, and a club's picks", () => {
  beforeEach(async () => {
    await db.delete(media);
    await db.delete(users);
  });

  const add = async (title: string, type: "movie" | "game", genres: string[]) => {
    const [row] = await db
      .insert(media)
      .values({
        title,
        type,
        genres,
        provider: type === "movie" ? "tmdb" : "igdb",
        providerId: title,
      })
      .returning({ id: media.id });
    return row?.id ?? "";
  };

  it("narrows a library and its counts to a genre, and says which genres it holds", async () => {
    const { caller } = await signedInAs("Ada");
    const [alien, heat, doom] = [
      await add("Alien", "movie", ["Horror", "Science Fiction"]),
      await add("Heat", "movie", ["Crime", "Thriller"]),
      await add("Doom", "game", ["Shooter"]),
    ];
    for (const mediaId of [alien, heat, doom])
      await caller.library.save({ mediaId, status: "want" });

    expect(await caller.library.genres()).toEqual([
      "Crime",
      "Horror",
      "Science fiction",
      "Shooter",
      "Thriller",
    ]);
    expect(await caller.library.genres({ type: "game" })).toEqual(["Shooter"]);

    const horror = await caller.library.list({ genre: "horror" });
    expect(horror.entries.map((entry) => entry.title)).toEqual(["Alien"]);
    expect(horror.counts).toEqual([{ type: "movie", status: "want", count: 1 }]);
    await expect(caller.library.list({ genre: "nope" })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
  });

  it("does the same on a profile, for only what the viewer may see", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    const [alien, doom] = [
      await add("Alien", "movie", ["Horror"]),
      await add("Doom", "game", ["Shooter"]),
    ];
    await ada.caller.library.save({ mediaId: alien, status: "want" });
    await ada.caller.library.save({ mediaId: doom, status: "want", visibility: "private" });

    expect(await grace.caller.profiles.libraryGenres({ username: "ada" })).toEqual(["Horror"]);
    expect(await ada.caller.profiles.libraryGenres({ username: "ada" })).toEqual([
      "Horror",
      "Shooter",
    ]);
    const shooters = await grace.caller.profiles.library({ username: "ada", genre: "shooter" });
    expect(shooters).toEqual([]);
    const horror = await grace.caller.profiles.library({ username: "ada", genre: "horror" });
    expect(horror.map((entry) => entry.title)).toEqual(["Alien"]);
  });

  it("gives each title on a list, and each club pick, its genres in the app's words", async () => {
    const { caller } = await signedInAs("Ada");
    const alien = await add("Alien", "movie", ["Horror", "Science Fiction"]);
    const list = await caller.lists.create({ name: "Scares", visibility: "public" });
    await caller.lists.addItem({ listId: list.id, mediaId: alien });
    const club = await caller.clubs.create({
      name: "Screamers",
      mediaTypes: ["movie"],
      access: "public",
    });
    await caller.clubs.addPick({ id: club.id, mediaId: alien });

    expect((await caller.lists.get({ id: list.id })).items[0]?.genres).toEqual([
      "Horror",
      "Science fiction",
    ]);
    expect((await caller.clubs.picks({ id: club.id }))[0]?.genres).toEqual([
      "Horror",
      "Science fiction",
    ]);
  });
});
