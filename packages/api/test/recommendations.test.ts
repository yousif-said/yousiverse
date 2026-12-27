import { db } from "@yousiverse/db";
import {
  creators,
  discoverTitles,
  linkSuggestions,
  media,
  mediaCredits,
  mediaLinks,
  similarChecks,
  similarTitles,
  users,
} from "@yousiverse/db/schema";
import { and, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { anonymous, signedInAs } from "./helpers";

type Caller = Awaited<ReturnType<typeof signedInAs>>["caller"];

async function addTitle(values: typeof media.$inferInsert) {
  const [title] = await db.insert(media).values(values).returning({ id: media.id });
  if (!title) throw new Error("The title was not created.");
  return title.id;
}

const MATRIX = { type: "movie", title: "The Matrix", provider: "tmdb", providerId: "603" } as const;
const SEVERANCE = {
  type: "tv",
  title: "Severance",
  provider: "tmdb",
  providerId: "95396",
} as const;
const HADES = { type: "game", title: "Hades", provider: "igdb", providerId: "113112" } as const;
const PIRANESI = {
  type: "book",
  title: "Piranesi",
  provider: "open_library",
  providerId: "OL20893680W",
} as const;

const rate = (caller: Caller, mediaId: string, outOfTen: number) =>
  caller.ratings.save({ target: { mediaId }, value: outOfTen * 4 });

describe("recommendations.forYou", () => {
  beforeEach(async () => {
    await db.delete(media);
    await db.delete(users);
  });

  it("requires signing in", async () => {
    await expect(anonymous.recommendations.forYou()).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
  });

  it("has nothing to go on until something is rated 7 or higher", async () => {
    const { caller } = await signedInAs("Ada");
    await rate(caller, await addTitle(MATRIX), 6.75);

    expect(await caller.recommendations.forYou()).toEqual({
      picks: [],
      morePicks: false,
      rows: [],
      linked: [],
      moreLinked: false,
      genres: [],
      types: [],
      hasLikedTitles: false,
      incomplete: false,
    });
    expect(await db.select().from(similarChecks)).toHaveLength(0);
  });

  it("suggests titles like a liked movie, best match first", async () => {
    const { caller } = await signedInAs("Ada");
    await rate(caller, await addTitle(MATRIX), 7);

    const { rows, hasLikedTitles, incomplete } = await caller.recommendations.forYou();

    expect({ hasLikedTitles, incomplete }).toEqual({ hasLikedTitles: true, incomplete: false });
    expect(rows).toHaveLength(1);
    expect(rows[0]?.seed).toEqual({
      mediaId: expect.any(String),
      type: "movie",
      providerId: "603",
      title: "The Matrix",
      releaseDate: null,
      releaseYear: null,
      posterUrl: null,
      backdropUrl: null,
      artHue: null,
      artSaturation: null,
      posterAspect: null,
      rating: 28,
      author: null,
    });
    expect(rows[0]?.titles).toHaveLength(6);
    expect(rows[0]?.titles[0]).toEqual({
      type: "movie",
      providerId: "604",
      title: "The Matrix Reloaded",
      releaseDate: "2003-05-15",
      releaseYear: 2003,
      posterUrl: expect.stringContaining("https://"),
      backdropUrl: expect.stringContaining("/w1280/"),
      average: null,
    });
  });

  it("gives a suggestion everyone's average once it is in the catalog and rated", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    const alan = await signedInAs("Alan");
    await rate(ada.caller, await addTitle(MATRIX), 9);
    const reloadedId = await addTitle({
      type: "movie",
      title: "The Matrix Reloaded",
      provider: "tmdb",
      providerId: "604",
    });
    const gameId = await addTitle({
      type: "game",
      title: "Same id, another medium",
      provider: "igdb",
      providerId: "604",
    });
    await rate(grace.caller, reloadedId, 8);
    await rate(alan.caller, reloadedId, 7);
    await rate(grace.caller, gameId, 2);

    const { rows } = await ada.caller.recommendations.forYou();

    expect(rows[0]?.titles[0]).toMatchObject({ providerId: "604", average: 30 });
    expect(rows[0]?.titles[1]?.average).toBeNull();
  });

  it("covers every media type, with an author's other books standing in for similar books", async () => {
    const { caller } = await signedInAs("Ada");
    await rate(caller, await addTitle(SEVERANCE), 10);
    await rate(caller, await addTitle(HADES), 9);
    await rate(caller, await addTitle(PIRANESI), 8);

    const { picks, rows } = await caller.recommendations.forYou();

    expect(picks.map((pick) => pick.type)).toEqual(["tv", "game", "book", "tv", "game", "book"]);
    expect(picks[0]).toMatchObject({
      title: "Emergence",
      because: ["Severance"],
      backdropUrl: expect.stringContaining("/w1280/"),
    });
    expect(rows.map((row) => row.seed.title)).toEqual(["Severance", "Hades", "Piranesi"]);
    expect(rows[1]?.titles.every((game) => game.backdropUrl === null)).toBe(true);
    expect(rows.map((row) => row.seed.author)).toEqual([null, null, "Susanna Clarke"]);
    expect([...picks, ...(rows[1]?.titles ?? [])]).toContainEqual(
      expect.objectContaining({ type: "game", title: "Hades II" }),
    );
    const books = [...picks, ...(rows[2]?.titles ?? [])].filter((title) => title.type === "book");
    expect(books.map((book) => book.title)).toEqual([
      "Jonathan Strange and Mr. Norrell",
      "The Ladies of Grace Adieu and Other Stories",
      "Wood at Midwinter",
    ]);
  });

  it("leaves out what is already in the library or already rated", async () => {
    const { caller } = await signedInAs("Ada");
    await rate(caller, await addTitle(MATRIX), 9);
    const reloadedId = await addTitle({
      type: "movie",
      title: "The Matrix Reloaded",
      provider: "tmdb",
      providerId: "604",
    });
    const genisysId = await addTitle({
      type: "movie",
      title: "Terminator Genisys",
      provider: "tmdb",
      providerId: "87101",
    });
    await caller.library.save({ mediaId: reloadedId, status: "want" });
    await rate(caller, genisysId, 3);

    const { rows } = await caller.recommendations.forYou();

    const suggested = rows.flatMap((row) => row.titles.map((title) => title.providerId));
    expect(suggested).not.toContain("604");
    expect(suggested).not.toContain("87101");
    expect(suggested).toHaveLength(6);
  });

  it("ignores another person's library when deciding what to leave out", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    await rate(ada.caller, await addTitle(MATRIX), 9);
    const reloadedId = await addTitle({
      type: "movie",
      title: "The Matrix Reloaded",
      provider: "tmdb",
      providerId: "604",
    });
    await grace.caller.library.save({ mediaId: reloadedId, status: "finished", rating: 30 });

    const { rows } = await ada.caller.recommendations.forYou();

    expect(rows[0]?.titles[0]).toMatchObject({ providerId: "604" });
    expect((await grace.caller.recommendations.forYou()).rows).toEqual([]);
  });

  it("does not count a rating of one episode as liking the show", async () => {
    const { caller } = await signedInAs("Ada");
    await addTitle(SEVERANCE);
    const show = await caller.media.tvShow({ providerId: "95396" });
    const season = await caller.media.season({ providerId: "95396", seasonNumber: 1 });
    const episodeId = season.episodes[0]?.id ?? "";
    await caller.ratings.save({ target: { episodeId }, value: 40 });

    expect(await caller.recommendations.forYou()).toMatchObject({
      rows: [],
      hasLikedTitles: false,
    });
    expect(show.title).toBe("Severance");
  });

  it("puts first what two liked titles agree on, and shows it only there", async () => {
    const { caller } = await signedInAs("Ada");
    const matrixId = await addTitle(MATRIX);
    const severanceId = await addTitle(SEVERANCE);
    await rate(caller, matrixId, 10);
    await rate(caller, severanceId, 9);
    await caller.recommendations.forYou();
    await db.delete(similarTitles).where(eq(similarTitles.mediaId, severanceId));
    await db.insert(similarTitles).values({
      mediaId: severanceId,
      position: 0,
      type: "movie",
      providerId: "604",
      title: "The Matrix Reloaded",
    });

    const { picks, rows } = await caller.recommendations.forYou();

    expect(picks[0]).toMatchObject({
      providerId: "604",
      because: ["The Matrix", "Severance"],
      average: null,
    });
    expect(rows.map((row) => row.seed.title)).toEqual(["The Matrix"]);
    expect(rows[0]?.titles.map((title) => title.providerId)).not.toContain("604");
  });

  it("keeps a title's similar titles for a month instead of asking again", async () => {
    const { caller } = await signedInAs("Ada");
    const matrixId = await addTitle(MATRIX);
    await rate(caller, matrixId, 8);
    await caller.recommendations.forYou();
    await db.delete(similarTitles);

    expect((await caller.recommendations.forYou()).rows).toEqual([]);

    await db
      .update(similarChecks)
      .set({ checkedAt: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000) })
      .where(eq(similarChecks.mediaId, matrixId));
    expect((await caller.recommendations.forYou()).rows).toHaveLength(1);
  });

  it("treats a title its provider does not know as having nothing similar", async () => {
    const { caller } = await signedInAs("Ada");
    await rate(
      caller,
      await addTitle({
        type: "movie",
        title: "Unknown",
        provider: "tmdb",
        providerId: "999999999",
      }),
      9,
    );

    expect(await caller.recommendations.forYou()).toEqual({
      picks: [],
      morePicks: false,
      rows: [],
      linked: [],
      moreLinked: false,
      genres: [],
      types: [],
      hasLikedTitles: true,
      incomplete: false,
    });
    expect(await db.select().from(similarChecks)).toHaveLength(1);
  });

  it("says so when a provider cannot be reached, and still shows the rest", async () => {
    const { caller } = await signedInAs("Ada");
    await rate(caller, await addTitle(MATRIX), 9);
    await rate(
      caller,
      await addTitle({ type: "movie", title: "Offline", provider: "tmdb", providerId: "424242" }),
      10,
    );

    const { rows, incomplete } = await caller.recommendations.forYou();

    expect(incomplete).toBe(true);
    expect(rows.map((row) => row.seed.title)).toEqual(["The Matrix"]);
  });
});

let nextId = 700_000;

describe("narrowing, hiding, and linking suggestions", () => {
  beforeEach(async () => {
    await db.delete(media);
    await db.delete(users);
  });

  const keys = (titles: { type: string; providerId: string }[]) =>
    titles.map((title) => `${title.type}:${title.providerId}`);
  type ForYou = Awaited<ReturnType<Caller["recommendations"]["forYou"]>>;
  const suggestions = (found: ForYou) => [
    ...found.picks,
    ...found.rows.flatMap((row) => row.titles),
  ];

  it("says which media and genres there are, and keeps to the ones asked for", async () => {
    const { caller } = await signedInAs("Ada");
    await rate(caller, await addTitle(MATRIX), 9);
    await rate(caller, await addTitle(HADES), 9);

    const everything = await caller.recommendations.forYou();
    expect(everything.types).toEqual(["movie", "game"]);
    expect(everything.genres).toEqual(expect.arrayContaining(["Action", "Science fiction"]));

    const games = await caller.recommendations.forYou({ types: ["game"] });
    expect(suggestions(games).length).toBeGreaterThan(0);
    expect(suggestions(games).every((title) => title.type === "game")).toBe(true);
    expect(games.types).toEqual(everything.types);
    expect(games.genres).toEqual(everything.genres);

    const sciFi = await caller.recommendations.forYou({ genre: "science-fiction" });
    const listed = await db.select().from(similarTitles);
    const isSciFi = new Set(
      listed
        .filter((title) => title.genres.some((word) => /sci(ence)?[- ]fi/i.test(word)))
        .map((title) => `${title.type}:${title.providerId}`),
    );
    expect(suggestions(sciFi).length).toBeGreaterThan(0);
    expect(keys(suggestions(sciFi)).every((key) => isSciFi.has(key))).toBe(true);
    expect(suggestions(sciFi).length).toBeLessThan(suggestions(everything).length);

    await expect(caller.recommendations.forYou({ genre: "no-such-genre" })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
  });

  it("keeps to the release years asked for", async () => {
    const { caller } = await signedInAs("Ada");
    await rate(caller, await addTitle(MATRIX), 9);
    await rate(caller, await addTitle(HADES), 9);

    const everything = suggestions(await caller.recommendations.forYou());
    const years = everything.flatMap((title) => title.releaseYear ?? []);
    const era = years.some((year) => year >= 2010 && year <= 2019) ? "2010s" : "2020s";
    const [from, to] = era === "2010s" ? [2010, 2019] : [2020, 2029];

    const inEra = suggestions(await caller.recommendations.forYou({ era }));
    expect(inEra.length).toBeGreaterThan(0);
    expect(
      inEra.every((title) => (title.releaseYear ?? 0) >= from && (title.releaseYear ?? 0) <= to),
    ).toBe(true);

    await expect(caller.recommendations.forYou({ era: "1890s" as never })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
  });

  it("never suggests a hidden title again, to that person, until it is restored", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    const matrix = await addTitle(MATRIX);
    await rate(ada.caller, matrix, 9);
    await rate(grace.caller, matrix, 9);
    const [first] = suggestions(await ada.caller.recommendations.forYou());
    if (!first) throw new Error("Nothing was suggested.");
    const { average: _average, releaseDate: _releaseDate, ...shown } = first;

    await ada.caller.recommendations.hide(shown);
    await ada.caller.recommendations.hide(shown);

    expect(keys(suggestions(await ada.caller.recommendations.forYou()))).not.toContain(
      keys([first])[0],
    );
    expect(keys(suggestions(await grace.caller.recommendations.forYou()))).toContain(
      keys([first])[0],
    );
    expect(await ada.caller.recommendations.hidden()).toEqual([shown]);
    expect(await grace.caller.recommendations.hidden()).toEqual([]);

    await ada.caller.recommendations.restore({ type: first.type, providerId: first.providerId });
    expect(await ada.caller.recommendations.hidden()).toEqual([]);
    expect(keys(suggestions(await ada.caller.recommendations.forYou()))).toContain(
      keys([first])[0],
    );
  });

  it("refuses to keep a picture that is not a web address, and needs signing in", async () => {
    const { caller } = await signedInAs("Ada");
    const title = {
      type: "movie",
      providerId: "604",
      title: "Reloaded",
      releaseYear: 2003,
    } as const;

    await expect(
      caller.recommendations.hide({
        ...title,
        posterUrl: "javascript:alert(1)",
        backdropUrl: null,
      }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(
      anonymous.recommendations.hide({ ...title, posterUrl: null, backdropUrl: null }),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(anonymous.recommendations.hidden()).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
  });

  it("brings along the other media of a franchise rated highly, from verified links only", async () => {
    const { caller } = await signedInAs("Ada");
    const film = await addTitle({
      type: "movie",
      title: "Dune",
      provider: "tmdb",
      providerId: "d1",
    });
    const book = await addTitle({
      type: "book",
      title: "Dune (the book)",
      provider: "open_library",
      providerId: "d2",
    });
    const sequel = await addTitle({
      type: "movie",
      title: "Dune: Part Two",
      provider: "tmdb",
      providerId: "d3",
    });
    const game = await addTitle({
      type: "game",
      title: "Dune II",
      provider: "igdb",
      providerId: "d4",
    });
    await addTitle({
      type: "tv",
      title: "Elsewhere",
      provider: "tmdb",
      providerId: "d5",
    });
    await db.insert(mediaLinks).values([
      { fromMediaId: film, toMediaId: book, kind: "adaptation_of", source: "manual" },
      { fromMediaId: sequel, toMediaId: film, kind: "sequel_of", source: "manual" },
      { fromMediaId: game, toMediaId: film, kind: "same_franchise", source: "manual" },
    ]);
    await db.insert(linkSuggestions).values({
      mediaId: film,
      targetType: "tv",
      targetProviderId: "d5",
      targetTitle: "Elsewhere",
      kind: "same_franchise",
    });
    await rate(caller, film, 8);

    const { linked } = await caller.recommendations.forYou();
    expect(linked.map((title) => [title.title, title.source.title]).sort()).toEqual([
      ["Dune (the book)", "Dune"],
      ["Dune II", "Dune"],
    ]);
    for (const item of linked) {
      expect(item.source).toMatchObject({
        type: "movie",
        providerId: "d1",
        title: "Dune",
      });
    }

    await caller.library.save({ mediaId: book, status: "want" });
    await caller.recommendations.hide({
      type: "game",
      providerId: "d4",
      title: "Dune II",
      releaseYear: null,
      posterUrl: null,
      backdropUrl: null,
    });
    expect((await caller.recommendations.forYou()).linked).toEqual([]);
  });
});

describe("recommendations.like", () => {
  beforeEach(async () => {
    await db.delete(media);
    await db.delete(users);
  });

  it("lists what a title's provider calls similar, marked with the viewer's status", async () => {
    const { caller } = await signedInAs("Ada");
    const matrix = await addTitle(MATRIX);

    const { titles, incomplete } = await caller.recommendations.like({ mediaId: matrix });

    expect(incomplete).toBe(false);
    expect(titles.length).toBeGreaterThan(5);
    expect(titles.length).toBeLessThanOrEqual(40);
    expect(titles[0]).toEqual({
      type: "movie",
      providerId: "604",
      title: "The Matrix Reloaded",
      releaseDate: "2003-05-15",
      releaseYear: 2003,
      posterUrl: expect.stringContaining("https://"),
      backdropUrl: expect.stringContaining("https://"),
      status: null,
    });
    expect(await db.select().from(media)).toHaveLength(1);

    const reloaded = await addTitle({
      type: "movie",
      title: "The Matrix Reloaded",
      provider: "tmdb",
      providerId: "604",
    });
    await caller.library.save({ mediaId: reloaded, status: "want" });
    const again = await caller.recommendations.like({ mediaId: matrix });
    expect(again.titles[0]?.status).toBe("want");
  });

  it("answers not found for a title that does not exist, and needs signing in", async () => {
    const { caller } = await signedInAs("Ada");
    const mediaId = "00000000-0000-4000-8000-000000000000";

    await expect(caller.recommendations.like({ mediaId })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(anonymous.recommendations.like({ mediaId })).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
  });

  it("includes cross-medium universe, creator, and genre matches with viewer status", async () => {
    await db.delete(creators);
    const { caller } = await signedInAs("Ada");
    const film = await addTitle({
      type: "movie",
      title: "Arrival",
      provider: "tmdb",
      providerId: "329865",
      genres: ["Science Fiction", "Drama"],
      posterUrl: "https://image.tmdb.org/t/p/w500/arrival.jpg",
    });
    const linkedBook = await addTitle({
      type: "book",
      title: "Story of Your Life",
      provider: "open_library",
      providerId: "OL999999W",
    });
    const sameCreatorTv = await addTitle({
      type: "tv",
      title: "Arrival Series",
      provider: "tmdb",
      providerId: "tv-arrival-1",
    });
    await addTitle({
      type: "book",
      title: "Contact",
      provider: "open_library",
      providerId: "OL888888W",
      genres: ["Science fiction"],
    });
    await db.insert(mediaLinks).values({
      fromMediaId: film,
      toMediaId: linkedBook,
      kind: "adaptation_of",
      source: "manual",
    });
    const [person] = await db
      .insert(creators)
      .values({ provider: "tmdb", providerId: "137427", name: "Denis Villeneuve" })
      .returning({ id: creators.id });
    if (!person) throw new Error("Creator not created");
    await db.insert(mediaCredits).values([
      { mediaId: film, creatorId: person.id, job: "director", position: 0 },
      { mediaId: sameCreatorTv, creatorId: person.id, job: "creator", position: 0 },
    ]);
    await caller.library.save({ mediaId: linkedBook, status: "want" });

    const { cross } = await caller.recommendations.like({ mediaId: film });
    expect(cross.map((item) => [item.title, item.matchKind, item.status])).toEqual([
      ["Story of Your Life", "universe", "want"],
      ["Arrival Series", "creator", null],
      ["Contact", "taste", null],
    ]);
    expect(cross[0]?.source).toMatchObject({
      type: "movie",
      providerId: "329865",
      title: "Arrival",
      posterUrl: "https://image.tmdb.org/t/p/w500/arrival.jpg",
    });
    expect(cross[1]?.creatorName).toBe("Denis Villeneuve");
    expect(cross[2]?.sharedGenres).toEqual(["Science fiction"]);
    await db.delete(creators);
  });
});

describe("seeing all of a part of For you", () => {
  beforeEach(async () => {
    await db.delete(media);
    await db.delete(users);
  });

  const listed = (mediaId: string, count: number) =>
    db.insert(similarTitles).values(
      Array.from({ length: count }, (_, position) => ({
        mediaId,
        position: 100 + position,
        type: "movie" as const,
        providerId: `more-${mediaId}-${position}`,
        title: `Another ${position}`,
      })),
    );

  it("goes on from the row or the picks shown first, a page at a time, until they run out", async () => {
    const { caller } = await signedInAs("Ada");
    const matrix = await addTitle(MATRIX);
    await rate(caller, matrix, 9);
    await rate(caller, await addTitle(HADES), 9);
    await caller.recommendations.forYou();
    await listed(matrix, 40);
    const start = await caller.recommendations.forYou();
    const row = start.rows.find(({ seed }) => seed.mediaId === matrix);
    expect(row).toMatchObject({ more: true });
    expect(start.morePicks).toBe(true);

    const keysOf = (titles: { type: string; providerId: string }[]) =>
      titles.map((title) => `${title.type}:${title.providerId}`);
    for (const [of, shown] of [
      [matrix, row?.titles ?? []],
      ["picks", start.picks],
    ] as const) {
      const all: string[] = [];
      for (let page = 1; ; page++) {
        const part = await caller.recommendations.forYouAll({ of, page });
        expect(part.picks.length).toBeLessThanOrEqual(24);
        all.push(...keysOf(part.picks));
        if (!part.more) break;
      }
      expect(all.slice(0, shown.length)).toEqual(keysOf(shown));
      expect(all.length).toBeGreaterThan(40);
      expect(new Set(all).size).toBe(all.length);
    }
    expect(await caller.recommendations.forYouAll({ of: matrix })).toMatchObject({
      seed: { title: "The Matrix", rating: 36 },
    });
  });

  it("has nothing for a title that is no row of theirs, and needs signing in", async () => {
    const { caller } = await signedInAs("Ada");
    const of = await addTitle(MATRIX);
    expect(await caller.recommendations.forYouAll({ of })).toEqual({
      picks: [],
      linked: [],
      seed: null,
      more: false,
      incomplete: false,
    });
    await expect(anonymous.recommendations.forYouAll({ of })).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
  });
});

describe("Across media", () => {
  beforeEach(async () => {
    await db.delete(media);
    await db.delete(users);
    await db.delete(creators);
    await db.delete(discoverTitles);
  });

  let made = 0;
  const add = (type: "movie" | "tv" | "game" | "book", title: string, genres: string[] = []) =>
    addTitle({
      type,
      title,
      genres,
      provider: type === "game" ? "igdb" : type === "book" ? "open_library" : "tmdb",
      providerId: `cross-${made++}`,
    });
  const link = (fromMediaId: string, toMediaId: string) =>
    db
      .insert(mediaLinks)
      .values({ fromMediaId, toMediaId, kind: "same_franchise", source: "manual" });
  const crossOf = async (caller: Caller, mediaId: string) =>
    (await caller.recommendations.like({ mediaId })).cross;

  it("never matches by broad genres alone, however many are shared", async () => {
    const { caller } = await signedInAs("Ada");
    const film = await add("movie", "Film", ["Action", "Adventure", "Drama", "Crime"]);
    await add("game", "Broad Game", ["Adventure", "Indie"]);
    await add("tv", "Broad Show", ["Action & Adventure", "Drama"]);
    await add("tv", "Crime Show", ["Crime", "Drama"]);

    expect((await crossOf(caller, film)).map((pick) => pick.title)).toEqual(["Crime Show"]);
  });

  it("does not match a story for children to one that is not, or a cartoon to a cartoon", async () => {
    const { caller } = await signedInAs("Ada");
    const show = await add("tv", "Grim Show", ["Animation", "Sci-Fi & Fantasy", "Action"]);
    await add("movie", "Birds", ["Animation", "Comedy", "Family", "Science Fiction", "Adventure"]);
    await add("movie", "Another Cartoon", ["Animation"]);
    await add("movie", "Grim Film", ["Animation", "Fantasy"]);

    expect((await crossOf(caller, show)).map((pick) => pick.title)).toEqual(["Grim Film"]);
  });

  it("takes a show's paired genre as one of the two, so it needs something more to go on", async () => {
    const { caller } = await signedInAs("Ada");
    const show = await add("tv", "Office Show", ["Mystery", "Drama", "Sci-Fi & Fantasy"]);
    await add("book", "Dragon Book", ["Fantasy"]);
    await add("movie", "Puzzle Film", ["Mystery", "Science Fiction"]);

    expect((await crossOf(caller, show)).map((pick) => pick.title)).toEqual(["Puzzle Film"]);
  });

  it("reads what a game is about from its description", async () => {
    const { caller } = await signedInAs("Ada");
    const [game] = await db
      .insert(media)
      .values({
        type: "game",
        title: "Precinct",
        provider: "igdb",
        providerId: "424242",
        genres: ["Role-playing (RPG)", "Indie"],
        overview: "A detective with no memory has a mystery to solve.",
      })
      .returning({ id: media.id });
    await add("tv", "Detective Show", ["Crime", "Mystery"]);
    await add("tv", "Farm Show", ["Family"]);

    const cross = await crossOf(caller, game?.id ?? "");
    expect(cross.map((pick) => [pick.title, pick.sharedGenres])).toEqual([
      ["Detective Show", ["Crime", "Mystery"]],
    ]);
  });

  it("never starts anyone on a sequel, and stops at six for one reason", async () => {
    const { caller } = await signedInAs("Ada");
    const film = await add("movie", "Film", ["Horror"]);
    const first = await add("book", "Book 1", ["Horror"]);
    for (let part = 2; part <= 9; part++) await add("book", `Book ${part}`, ["Horror"]);
    const sequel = await add("book", "Book 1, Continued", ["Horror"]);
    await db
      .insert(mediaLinks)
      .values({ fromMediaId: sequel, toMediaId: first, kind: "sequel_of", source: "manual" });

    const titles = (await crossOf(caller, film)).map((pick) => pick.title);
    expect(titles).toHaveLength(6);
    expect(titles).not.toContain("Book 1, Continued");
  });

  it("leaves out what is rated poorly, and puts what is well thought of first", async () => {
    const { caller } = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    const film = await add("movie", "Film", ["Horror"]);
    await add("book", "A Plain Book", ["Horror"]);
    await rate(grace.caller, await add("book", "Loved Book", ["Horror"]), 9);
    await rate(grace.caller, await add("book", "Poor Book", ["Horror"]), 3);

    expect((await crossOf(caller, film)).map((pick) => pick.title)).toEqual([
      "Loved Book",
      "A Plain Book",
    ]);
  });

  it("follows verified links past the first step, nearest first", async () => {
    const { caller } = await signedInAs("Ada");
    const film = await add("movie", "First Film");
    const second = await add("movie", "Second Film");
    const near = await add("book", "Near Book");
    const far = await add("game", "Far Game");
    await link(film, second);
    await link(film, near);
    await link(second, far);

    const cross = await crossOf(caller, film);
    expect(cross.map((pick) => [pick.title, pick.matchKind])).toEqual([
      ["Near Book", "universe"],
      ["Far Game", "universe"],
    ]);
  });

  it("knows an author and a screenwriter of one name as one creator, and never goes by the cast", async () => {
    const { caller } = await signedInAs("Ada");
    const book = await add("book", "Novel");
    const film = await add("movie", "Written Film");
    const acted = await add("movie", "Film With a Cameo");
    const credited = async (provider: "tmdb" | "open_library", name: string) => {
      const [row] = await db
        .insert(creators)
        .values({ provider, providerId: `${provider}-${name}`, name })
        .returning({ id: creators.id });
      return row?.id ?? "";
    };
    const author = await credited("open_library", "Neil Writer");
    const writer = await credited("tmdb", "Neil Writer");
    await db.insert(mediaCredits).values([
      { mediaId: book, creatorId: author, job: "author", position: 0 },
      { mediaId: film, creatorId: writer, job: "writer", position: 0 },
      { mediaId: acted, creatorId: writer, job: "cast", position: 0 },
    ]);

    expect(
      (await crossOf(caller, book)).map((pick) => [pick.title, pick.matchKind, pick.creatorName]),
    ).toEqual([["Written Film", "creator", "Neil Writer"]]);
  });

  it("mixes the reasons and the media instead of repeating one", async () => {
    const { caller } = await signedInAs("Ada");
    const wars = await add("movie", "Wars");
    const horror = await add("movie", "Fright", ["Horror"]);
    for (const title of ["Wars One", "Wars Two", "Wars Three", "Wars Four"]) {
      await link(wars, await add("book", title));
    }
    await add("game", "Fright Game", ["Horror"]);
    await rate(caller, wars, 10);
    await rate(caller, horror, 10);

    const { linked } = await caller.recommendations.forYou();
    expect(linked.slice(0, 3).map((pick) => pick.source.title)).toContain("Fright");
    expect(linked).toHaveLength(5);
  });

  it("keeps out what is hidden, and what is already begun unless it is linked", async () => {
    const { caller } = await signedInAs("Ada");
    const film = await add("movie", "Film", ["Horror"]);
    const linked = await add("book", "Linked Book");
    await link(film, linked);
    await rate(caller, linked, 8);
    await rate(caller, await add("book", "Read Book", ["Horror"]), 8);
    await add("book", "Hidden Book", ["Horror"]);
    const wanted = await add("book", "Wanted Book", ["Horror"]);
    await caller.library.save({ mediaId: wanted, status: "want" });
    const [hidden] = (await crossOf(caller, film)).filter((pick) => pick.title === "Hidden Book");
    if (!hidden) throw new Error("Nothing to hide.");
    await caller.recommendations.hide({
      type: hidden.type,
      providerId: hidden.providerId,
      title: hidden.title,
      releaseYear: null,
      posterUrl: null,
      backdropUrl: null,
    });

    expect((await crossOf(caller, film)).map((pick) => [pick.title, pick.status])).toEqual([
      ["Linked Book", "finished"],
      ["Wanted Book", "want"],
    ]);
  });
});

describe("cross-media picks from Discover", () => {
  beforeEach(async () => {
    await db.delete(media);
    await db.delete(users);
    await db.delete(discoverTitles);
  });

  it("draws on the stored shelves, acclaimed titles first, for every medium", async () => {
    const { caller } = await signedInAs("Ada");
    const film = await addTitle({ ...MATRIX, genres: ["Science Fiction", "Thriller"] });
    const shelved = (shelf: string, type: "tv" | "game" | "book", title: string) => ({
      shelf,
      type,
      title,
      position: 0,
      providerId: `${shelf}-${title}`,
      releaseDate: "2099-01-01",
      genres: ["Science fiction", "Thriller"],
    });
    await db
      .insert(discoverTitles)
      .values([
        shelved("trending:book", "book", "A Trending Book"),
        { ...shelved("acclaimed:book", "book", "Praised Book"), position: 1 },
        shelved("trending:tv", "tv", "A Trending Show"),
        shelved("acclaimed:game", "game", "Praised Game"),
        shelved("new:game", "game", "Only New"),
      ]);

    const { cross } = await caller.recommendations.like({ mediaId: film });
    const titles = cross.map((pick) => pick.title);
    expect(titles).toEqual(
      expect.arrayContaining(["Praised Book", "A Trending Show", "Praised Game"]),
    );
    expect(titles).not.toContain("Only New");
    expect(cross.every((pick) => pick.releaseDate === "2099-01-01")).toBe(true);
    const books = cross.filter((pick) => pick.type === "book").map((pick) => pick.title);
    expect(books[0]).toBe("Praised Book");
    await db.delete(discoverTitles);
  });
});

describe("recommendations.friends and forUs", () => {
  beforeEach(async () => {
    await db.delete(media);
    await db.delete(users);
  });

  const film = (title: string) =>
    addTitle({ type: "movie", title, provider: "tmdb", providerId: String(nextId++) });

  type Person = Awaited<ReturnType<typeof signedInAs>>;
  async function befriend(a: Person, b: Person) {
    await a.caller.follows.follow({ username: b.user.name.toLowerCase() });
    await b.caller.follows.follow({ username: a.user.name.toLowerCase() });
  }
  const want = (person: Person, mediaId: string, visibility?: "friends" | "private") =>
    person.caller.library.save({ mediaId, status: "want", visibility });

  it("lists friends only, by username, and never across a block", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    await signedInAs("Linus");
    const mara = await signedInAs("Mara");
    await befriend(ada, mara);
    await befriend(ada, grace);
    await ada.caller.follows.follow({ username: "linus" });

    expect(await ada.caller.recommendations.friends()).toEqual([
      { username: "grace", name: "Grace", picture: null },
      { username: "mara", name: "Mara", picture: null },
    ]);

    await mara.caller.safety.block({ username: "ada" });
    expect(await ada.caller.recommendations.friends()).toEqual([
      { username: "grace", name: "Grace", picture: null },
    ]);
  });

  it("puts what more of the group wants first, and says who wants each", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    const linus = await signedInAs("Linus");
    await befriend(ada, grace);
    await befriend(ada, linus);
    const [all, two, one] = [await film("All three"), await film("Two of us"), await film("Mine")];
    for (const person of [ada, grace, linus]) await want(person, all);
    await want(grace, two);
    await want(linus, two);
    await want(ada, one);

    const { wanted } = await ada.caller.recommendations.forUs({ usernames: ["grace", "Linus"] });

    expect(wanted.map((pick) => [pick.title, pick.wantedBy, pick.everyone])).toEqual([
      ["All three", ["ada", "grace", "linus"], true],
      ["Two of us", ["grace", "linus"], false],
      ["Mine", ["ada"], false],
    ]);
    expect(wanted[0]).toMatchObject({ type: "movie", mediaId: all });
  });

  it("leaves the asker out when told to: their wants and what they finished count for nothing", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    const linus = await signedInAs("Linus");
    await befriend(ada, grace);
    await befriend(ada, linus);
    const [both, mine, seen] = [await film("Both"), await film("Mine"), await film("Seen by me")];
    for (const person of [grace, linus]) await want(person, both);
    await want(ada, mine);
    await want(grace, seen);
    await rate(ada.caller, seen, 9);

    const { wanted } = await ada.caller.recommendations.forUs({
      usernames: ["grace", "linus"],
      withMe: false,
    });

    expect(wanted.map((pick) => [pick.title, pick.wantedBy, pick.everyone])).toEqual([
      ["Both", ["grace", "linus"], true],
      ["Seen by me", ["grace"], false],
    ]);
  });

  it("never offers what any of them has finished or dropped", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    await befriend(ada, grace);
    const [seen, quit, open] = [await film("Seen"), await film("Quit"), await film("Open")];
    for (const mediaId of [seen, quit, open]) await want(ada, mediaId);
    await rate(grace.caller, seen, 9);
    await grace.caller.library.save({ mediaId: quit, status: "dropped" });

    const { wanted, behind } = await ada.caller.recommendations.forUs({ usernames: ["grace"] });

    expect(wanted.map((pick) => pick.title)).toEqual(["Open"]);
    expect(behind).toEqual([]);
  });

  it("says where a title several of them want went, when another has finished it", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    const linus = await signedInAs("Linus");
    await befriend(ada, grace);
    await befriend(ada, linus);
    const [popular, mine] = [await film("Popular"), await film("Mine")];
    await want(ada, popular);
    await want(grace, popular);
    await want(ada, mine);
    await rate(linus.caller, popular, 9);

    const two = await ada.caller.recommendations.forUs({ usernames: ["grace"] });
    const three = await ada.caller.recommendations.forUs({ usernames: ["grace", "linus"] });

    expect(two.wanted.map((pick) => pick.title)).toEqual(["Popular", "Mine"]);
    expect(three.wanted.map((pick) => pick.title)).toEqual(["Mine"]);
    expect(three.behind).toEqual([
      expect.objectContaining({
        title: "Popular",
        wantedBy: ["ada", "grace"],
        finishedBy: ["linus"],
        droppedBy: [],
      }),
    ]);
  });

  it("uses only what each friend lets the viewer see", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    await befriend(ada, grace);
    const [shown, forFriends, hidden] = [
      await film("Shown"),
      await film("For friends"),
      await film("Hidden"),
    ];
    await want(grace, shown);
    await want(grace, forFriends, "friends");
    await want(grace, hidden, "private");
    await want(ada, hidden, "private");

    const { wanted } = await ada.caller.recommendations.forUs({ usernames: ["grace"] });

    expect(wanted.map((pick) => [pick.title, pick.wantedBy])).toEqual([
      ["For friends", ["grace"]],
      ["Hidden", ["ada"]],
      ["Shown", ["grace"]],
    ]);
  });

  it("then suggests titles like the ones they liked, saying whose taste each comes from", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    await befriend(ada, grace);
    const matrix = await addTitle(MATRIX);
    const hades = await addTitle(HADES);
    await rate(grace.caller, matrix, 9);
    await rate(ada.caller, hades, 8);

    const { suggested, incomplete } = await ada.caller.recommendations.forUs({
      usernames: ["grace"],
    });

    expect(incomplete).toBe(false);
    expect(suggested.length).toBeGreaterThan(2);
    expect(suggested).toContainEqual(
      expect.objectContaining({
        type: "movie",
        because: [{ title: "The Matrix", username: "grace", rating: 36 }],
      }),
    );
    expect(suggested).toContainEqual(
      expect.objectContaining({
        type: "game",
        because: [{ title: "Hades", username: "ada", rating: 32 }],
      }),
    );
    const keys = suggested.map((title) => `${title.type}:${title.providerId}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).not.toContain("movie:603");
    expect(keys).not.toContain("game:113112");
  });

  it("puts first what suits both of them, naming whose taste it comes from", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    await befriend(ada, grace);
    const matrix = await addTitle(MATRIX);
    const severance = await addTitle(SEVERANCE);
    await rate(ada.caller, matrix, 10);
    await rate(grace.caller, severance, 9);
    await ada.caller.recommendations.forUs({ usernames: ["grace"] });
    const deep = (
      await db.select().from(similarTitles).where(eq(similarTitles.mediaId, matrix))
    ).sort((a, b) => b.position - a.position)[0];
    if (!deep) throw new Error("Nothing is similar to the movie.");
    await db
      .insert(similarTitles)
      .values({ ...deep, id: undefined, mediaId: severance, position: 0 });

    const { suggested } = await ada.caller.recommendations.forUs({ usernames: ["grace"] });

    expect(suggested[0]).toMatchObject({
      providerId: deep.providerId,
      because: [
        { title: "Severance", username: "grace", rating: 36 },
        { title: "The Matrix", username: "ada", rating: 40 },
      ],
    });
  });

  it("leaves out what is like a title one of them rated low, and says whose favourites are missing", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    await befriend(ada, grace);
    const matrix = await addTitle(MATRIX);
    const severance = await addTitle(SEVERANCE);
    await rate(ada.caller, matrix, 9);
    await rate(grace.caller, severance, 2);
    const before = await ada.caller.recommendations.forUs({ usernames: ["grace"] });
    const first = before.suggested[0];
    if (!first) throw new Error("Nothing was suggested.");
    const [listed] = await db
      .select()
      .from(similarTitles)
      .where(
        and(eq(similarTitles.mediaId, matrix), eq(similarTitles.providerId, first.providerId)),
      );
    if (!listed) throw new Error("The suggestion is not on the movie's list.");
    await db
      .insert(similarTitles)
      .values({ ...listed, id: undefined, mediaId: severance, position: 0 });

    const after = await ada.caller.recommendations.forUs({ usernames: ["grace"] });

    expect(after.withoutFavourites).toEqual(["grace"]);
    expect(after.suggested.length).toBeGreaterThan(0);
    expect(after.suggested.map((title) => title.providerId)).not.toContain(first.providerId);
  });

  it("keeps to the media asked for, in what they might like and what they want", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    await befriend(ada, grace);
    await rate(grace.caller, await addTitle(MATRIX), 9);
    await rate(ada.caller, await addTitle(HADES), 8);
    await want(ada, await film("A film to want"));

    const { suggested, wanted } = await ada.caller.recommendations.forUs({
      usernames: ["grace"],
      types: ["game"],
    });

    expect(suggested.length).toBeGreaterThan(0);
    expect(suggested.every((title) => title.type === "game")).toBe(true);
    expect(wanted).toEqual([]);
  });

  it("leaves a suggestion out once one of them has it in their library", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    await befriend(ada, grace);
    const matrix = await addTitle(MATRIX);
    await rate(ada.caller, matrix, 9);
    const before = await ada.caller.recommendations.forUs({ usernames: ["grace"] });
    const first = before.suggested[0];
    if (!first) throw new Error("Nothing was suggested.");

    const stored = await addTitle({
      type: first.type,
      title: first.title,
      provider: "tmdb",
      providerId: first.providerId,
    });
    await rate(grace.caller, stored, 6);

    const after = await ada.caller.recommendations.forUs({ usernames: ["grace"] });
    expect(after.suggested.map((title) => title.providerId)).not.toContain(first.providerId);
  });

  it("can include what some of them have seen, saying who, but never what all have", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    await befriend(ada, grace);
    const [both, one, all] = [
      await film("Both want"),
      await film("One saw"),
      await film("All saw"),
    ];
    await want(ada, both);
    await want(grace, both);
    await want(ada, one);
    await grace.caller.library.save({ mediaId: one, status: "finished", rating: 30 });
    await ada.caller.library.save({ mediaId: all, status: "finished", rating: 30 });
    await grace.caller.library.save({ mediaId: all, status: "finished", rating: 30 });
    const names = (titles: { title: string }[]) => titles.map((title) => title.title);

    const unseen = await ada.caller.recommendations.forUs({ usernames: ["grace"] });
    expect(names(unseen.wanted)).toEqual(["Both want"]);

    const withSeen = await ada.caller.recommendations.forUs({ usernames: ["grace"], seen: true });
    expect(names(withSeen.wanted)).toEqual(["Both want", "One saw"]);
    expect(withSeen.wanted[1]).toMatchObject({ wantedBy: ["ada"], finishedBy: ["grace"] });
    expect(withSeen.behind).toEqual([]);
  });

  it("suggests again what one of them finished when asked to include it, and never what the asker hid", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    await befriend(ada, grace);
    await rate(ada.caller, await addTitle(MATRIX), 9);
    const before = await ada.caller.recommendations.forUs({ usernames: ["grace"] });
    const [first, second] = before.suggested;
    if (!first || !second) throw new Error("Too little was suggested.");
    const stored = await addTitle({
      type: first.type,
      title: first.title,
      provider: "tmdb",
      providerId: first.providerId,
    });
    await grace.caller.library.save({ mediaId: stored, status: "finished", rating: 30 });
    const ids = (found: typeof before) => found.suggested.map((title) => title.providerId);

    expect(ids(await ada.caller.recommendations.forUs({ usernames: ["grace"] }))).not.toContain(
      first.providerId,
    );
    const withSeen = await ada.caller.recommendations.forUs({ usernames: ["grace"], seen: true });
    expect(withSeen.suggested.find((title) => title.providerId === first.providerId)).toMatchObject(
      { finishedBy: ["grace"] },
    );

    const { because: _because, finishedBy: _finishedBy, ...shown } = second;
    await ada.caller.recommendations.hide(shown);
    expect(ids(await ada.caller.recommendations.forUs({ usernames: ["grace"] }))).not.toContain(
      second.providerId,
    );
    expect(ids(await grace.caller.recommendations.forUs({ usernames: ["ada"] }))).toContain(
      second.providerId,
    );
  });

  it("keeps to a genre, and says which genres there are", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    await befriend(ada, grace);
    const western = await addTitle({
      type: "movie",
      title: "A Western",
      provider: "tmdb",
      providerId: "w1",
      genres: ["Western"],
    });
    const comedy = await addTitle({
      type: "movie",
      title: "A Comedy",
      provider: "tmdb",
      providerId: "c1",
      genres: ["Comedy"],
    });
    await want(ada, western);
    await want(grace, comedy);

    const everything = await ada.caller.recommendations.forUs({ usernames: ["grace"] });
    expect(everything.genres).toEqual(["Comedy", "Western"]);

    const westerns = await ada.caller.recommendations.forUs({
      usernames: ["grace"],
      genre: "western",
    });
    expect(westerns.wanted.map((title) => title.title)).toEqual(["A Western"]);
    expect(westerns.genres).toEqual(["Comedy", "Western"]);
  });

  it("is for friends: needs signing in, people who exist, and people who follow back", async () => {
    const ada = await signedInAs("Ada");
    await signedInAs("Grace");
    await ada.caller.follows.follow({ username: "grace" });

    await expect(anonymous.recommendations.forUs({ usernames: ["ada"] })).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    await expect(anonymous.recommendations.friends()).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    await expect(ada.caller.recommendations.forUs({ usernames: ["nobody"] })).rejects.toMatchObject(
      { code: "NOT_FOUND" },
    );
    for (const username of ["grace", "ada"]) {
      await expect(
        ada.caller.recommendations.forUs({ usernames: [username] }),
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
    }
    await expect(ada.caller.recommendations.forUs({ usernames: [] })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    await expect(
      ada.caller.recommendations.forUs({ usernames: ["a", "b", "c", "d", "e", "f"] }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });
});
