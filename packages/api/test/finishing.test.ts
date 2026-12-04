import { db } from "@yousiverse/db";
import {
  episodes,
  episodeWatches,
  libraryEntries,
  lists,
  media,
  ratings,
  reviews,
  seasons,
  users,
} from "@yousiverse/db/schema";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { signedInAs } from "./helpers";

const DAY_MS = 24 * 60 * 60 * 1000;
const day = (offset: number) => new Date(Date.now() + offset * DAY_MS).toISOString().slice(0, 10);

let movie: string;
let show: string;
let season: string;
/** Two episodes that have aired and one that has not. */
let aired: string[];
let upcoming: string;

beforeEach(async () => {
  await db.delete(users);
  await db.delete(media);
  const titles = await db
    .insert(media)
    .values([
      { type: "movie", title: "The Matrix", provider: "tmdb", providerId: "603" },
      { type: "tv", title: "Severance", provider: "tmdb", providerId: "95396" },
    ])
    .returning({ id: media.id });
  [movie, show] = titles.map((title) => title.id) as [string, string];
  const [added] = await db
    .insert(seasons)
    .values({ mediaId: show, seasonNumber: 1, name: "Season 1" })
    .returning({ id: seasons.id });
  season = added?.id as string;
  const added2 = await db
    .insert(episodes)
    .values([
      { seasonId: season, episodeNumber: 1, name: "One", airDate: day(-14) },
      { seasonId: season, episodeNumber: 2, name: "Two", airDate: day(-7) },
      { seasonId: season, episodeNumber: 3, name: "Three", airDate: day(7) },
    ])
    .returning({ id: episodes.id });
  const ids = added2.map((episode) => episode.id);
  aired = ids.slice(0, 2);
  upcoming = ids[2] as string;
});

const entryOf = async (caller: Awaited<ReturnType<typeof signedInAs>>["caller"], mediaId: string) =>
  (await caller.library.entry({ mediaId }))?.status ?? null;

describe("finishing and rating are one act", () => {
  it("refuses to finish a title without a rating, and adds nothing", async () => {
    const { caller } = await signedInAs("Ada");

    await expect(caller.library.save({ mediaId: movie, status: "finished" })).rejects.toMatchObject(
      { code: "PRECONDITION_FAILED" },
    );
    expect(await db.$count(libraryEntries)).toBe(0);
  });

  it("finishes a title with the rating sent along, or with one given before", async () => {
    const { caller } = await signedInAs("Ada");

    await caller.library.save({ mediaId: movie, status: "finished", rating: 34 });
    expect(await entryOf(caller, movie)).toBe("finished");
    expect((await caller.ratings.summary({ target: { mediaId: movie } })).mine).toBe(34);

    // Out of finished and back: the rating it already has is enough.
    await caller.library.save({ mediaId: movie, status: "want" });
    await caller.library.save({ mediaId: movie, status: "finished" });
    expect(await entryOf(caller, movie)).toBe("finished");
    expect(await db.$count(ratings)).toBe(1);
  });

  it("does not take an episode's rating for the show's", async () => {
    const { caller } = await signedInAs("Ada");
    await caller.ratings.save({ target: { episodeId: aired[0] as string }, value: 30 });

    await expect(caller.library.save({ mediaId: show, status: "finished" })).rejects.toMatchObject({
      code: "PRECONDITION_FAILED",
    });
  });

  it("finishes a title when it is rated: new, wanted, or in progress", async () => {
    const { caller } = await signedInAs("Ada");

    expect(await caller.ratings.save({ target: { mediaId: movie }, value: 30 })).toEqual({
      finished: true,
      watched: false,
    });
    expect(await entryOf(caller, movie)).toBe("finished");

    // Changing the rating of something already finished finishes nothing new.
    expect(await caller.ratings.save({ target: { mediaId: movie }, value: 32 })).toEqual({
      finished: false,
      watched: false,
    });

    await caller.library.save({ mediaId: show, status: "in_progress" });
    await caller.ratings.save({ target: { mediaId: show }, value: 36 });
    expect(await entryOf(caller, show)).toBe("finished");
  });

  it("leaves a dropped title dropped when it is rated", async () => {
    const { caller } = await signedInAs("Ada");
    await caller.library.save({ mediaId: movie, status: "dropped" });

    expect(await caller.ratings.save({ target: { mediaId: movie }, value: 8 })).toMatchObject({
      finished: false,
    });
    expect(await entryOf(caller, movie)).toBe("dropped");
  });

  it("keeps the rating of a finished title until it is moved out of finished", async () => {
    const { caller } = await signedInAs("Ada");
    await caller.ratings.save({ target: { mediaId: movie }, value: 30 });

    await expect(caller.ratings.remove({ target: { mediaId: movie } })).rejects.toMatchObject({
      code: "PRECONDITION_FAILED",
    });
    expect(await db.$count(ratings)).toBe(1);

    await caller.library.save({ mediaId: movie, status: "in_progress" });
    await caller.ratings.remove({ target: { mediaId: movie } });
    expect(await db.$count(ratings)).toBe(0);
    expect(await entryOf(caller, movie)).toBe("in_progress");
  });

  it("never adds several titles as finished", async () => {
    const { caller } = await signedInAs("Ada");

    await expect(
      // @ts-expect-error: the input type leaves "finished" out.
      caller.library.saveMany({ mediaIds: [movie], status: "finished" }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });
});

describe("episodes", () => {
  it("marks an episode watched when it is rated, and starts the show", async () => {
    const { caller } = await signedInAs("Ada");

    expect(
      await caller.ratings.save({ target: { episodeId: aired[0] as string }, value: 30 }),
    ).toEqual({ finished: false, watched: true });
    expect(await caller.library.watchedEpisodes({ mediaId: show })).toEqual([aired[0]]);
    expect(await entryOf(caller, show)).toBe("in_progress");

    // A second rating of the same episode marks nothing new.
    expect(
      await caller.ratings.save({ target: { episodeId: aired[0] as string }, value: 32 }),
    ).toMatchObject({ watched: false });
  });

  it("marks an episode watched without asking for a rating", async () => {
    const { caller } = await signedInAs("Ada");

    await caller.library.setWatched({ episodeId: aired[0] as string, watched: true });

    expect(await db.$count(episodeWatches)).toBe(1);
    expect(await db.$count(ratings)).toBe(0);
  });

  it("takes an episode's rating with it when it is unmarked, and says what went", async () => {
    const { caller } = await signedInAs("Ada");
    await caller.ratings.save({ target: { episodeId: aired[0] as string }, value: 30 });

    expect(
      await caller.library.setWatched({ episodeId: aired[0] as string, watched: false }),
    ).toEqual({ rating: 30 });
    expect(await db.$count(episodeWatches)).toBe(0);
    expect(await db.$count(ratings)).toBe(0);

    // Unmarking an episode that was never rated has no rating to give back.
    await caller.library.setWatched({ episodeId: aired[0] as string, watched: true });
    expect(
      await caller.library.setWatched({ episodeId: aired[0] as string, watched: false }),
    ).toEqual({ rating: null });
  });

  it("marks a season's aired episodes watched at once, and clears them at once", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    await ada.caller.library.setWatched({ episodeId: aired[0] as string, watched: true });
    await grace.caller.library.setWatched({ episodeId: aired[0] as string, watched: true });

    expect(await ada.caller.library.setSeasonWatched({ seasonId: season, watched: true })).toEqual({
      changed: 1,
    });
    expect((await ada.caller.library.watchedEpisodes({ mediaId: show })).sort()).toEqual(
      [...aired].sort(),
    );
    expect(await ada.caller.library.watchedEpisodes({ mediaId: show })).not.toContain(upcoming);
    expect(await entryOf(ada.caller, show)).toBe("in_progress");

    await ada.caller.ratings.save({ target: { episodeId: aired[1] as string }, value: 28 });
    await grace.caller.ratings.save({ target: { episodeId: aired[0] as string }, value: 24 });
    expect(await ada.caller.library.setSeasonWatched({ seasonId: season, watched: false })).toEqual(
      { changed: 2 },
    );
    expect(await ada.caller.library.watchedEpisodes({ mediaId: show })).toEqual([]);
    // The season's ratings go with its marks, and only the person's own.
    expect(await db.$count(ratings)).toBe(1);
    // Nobody else's marks are touched.
    expect(await grace.caller.library.watchedEpisodes({ mediaId: show })).toEqual([aired[0]]);
  });

  it("leaves a show's status alone when it is finished or dropped", async () => {
    const { caller } = await signedInAs("Ada");
    await caller.library.save({ mediaId: show, status: "dropped" });

    await caller.library.setSeasonWatched({ seasonId: season, watched: true });

    expect(await entryOf(caller, show)).toBe("dropped");
  });

  it("answers NOT_FOUND for a season that does not exist", async () => {
    const { caller } = await signedInAs("Ada");

    await expect(
      caller.library.setSeasonWatched({
        seasonId: "0b0e7a52-2d0a-4d3e-9a43-0d6f3f1f6a11",
        watched: true,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("a person's usual visibility", () => {
  it("is everyone until they choose, and is then used for whatever they add next", async () => {
    const { caller, user } = await signedInAs("Ada");
    expect(await caller.home.shell()).toMatchObject({ defaultVisibility: null });
    await caller.library.save({ mediaId: movie, status: "want" });

    await caller.profiles.setDefaultVisibility({ visibility: "friends" });
    expect(await caller.home.shell()).toMatchObject({ defaultVisibility: "friends" });
    expect(await caller.profiles.me()).toMatchObject({ defaultVisibility: "friends" });

    await caller.library.setWatched({ episodeId: aired[0] as string, watched: true });
    await caller.reviews.save({ target: { mediaId: movie }, rating: 32, body: "Good." });
    const list = await caller.lists.create({ name: "Mine" });

    // What was there before keeps what it had.
    expect(await caller.library.entry({ mediaId: movie })).toMatchObject({ visibility: "public" });
    expect(await caller.library.entry({ mediaId: show })).toMatchObject({ visibility: "friends" });
    const [review] = await db.select().from(reviews).where(eq(reviews.userId, user.id));
    expect(review?.visibility).toBe("friends");
    const [made] = await db.select().from(lists).where(eq(lists.id, list.id));
    expect(made?.visibility).toBe("friends");
  });

  it("gives way to what is chosen for one thing, and never changes it on a later save", async () => {
    const { caller } = await signedInAs("Ada");
    await caller.profiles.setDefaultVisibility({ visibility: "private" });

    await caller.library.save({ mediaId: movie, status: "want", visibility: "public" });
    await caller.library.save({ mediaId: movie, status: "in_progress" });
    expect(await caller.library.entry({ mediaId: movie })).toMatchObject({ visibility: "public" });

    // A title that a rating puts in the library takes the usual one.
    await caller.ratings.save({ target: { mediaId: show }, value: 30 });
    expect(await caller.library.entry({ mediaId: show })).toMatchObject({
      status: "finished",
      visibility: "private",
    });
  });
});
