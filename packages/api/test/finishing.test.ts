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

    await caller.library.save({ mediaId: show, status: "dropped" });
    await caller.ratings.save({ target: { mediaId: show }, value: 20 });
    await caller.library.save({ mediaId: show, status: "finished" });
    expect(await entryOf(caller, show)).toBe("finished");
    expect(await db.$count(ratings)).toBe(2);
  });

  it("deletes the rating and review of a title moved back, once told to, and can restore both", async () => {
    const { caller } = await signedInAs("Ada");
    const target = { mediaId: movie };
    await caller.reviews.save({ target, body: "He is the one.", spoiler: true, rating: 34 });

    await expect(caller.library.save({ ...target, status: "want" })).rejects.toMatchObject({
      code: "CONFLICT",
    });
    expect(await entryOf(caller, movie)).toBe("finished");
    expect(await caller.library.verdict(target)).toEqual({ rated: true, review: { replies: 0 } });

    const { removed } = await caller.library.save({
      ...target,
      status: "want",
      deleteVerdict: true,
    });
    expect(await entryOf(caller, movie)).toBe("want");
    expect(await db.$count(ratings)).toBe(0);
    expect(await db.$count(reviews)).toBe(0);

    await caller.library.restore({ ...target, ...(removed as NonNullable<typeof removed>) });
    expect(await entryOf(caller, movie)).toBe("finished");
    const { mine } = await caller.reviews.list({ target });
    expect(mine).toMatchObject({ body: "He is the one.", spoiler: true, rating: 34 });
  });

  it("keeps the rating and review of a finished title they decide they didn't finish", async () => {
    const { caller } = await signedInAs("Ada");
    const target = { mediaId: movie };
    await caller.reviews.save({ target, body: "Lost me.", rating: 12 });

    expect(await caller.library.save({ ...target, status: "dropped" })).toMatchObject({
      removed: null,
    });
    expect((await caller.reviews.list({ target })).mine).toMatchObject({ rating: 12 });
  });

  it("rates and reviews a title they didn't finish without finishing it", async () => {
    const { caller } = await signedInAs("Ada");
    const target = { mediaId: movie };
    await caller.library.save({ ...target, status: "dropped", rating: 12 });
    await caller.reviews.save({ target, body: "Lost me." });

    expect(await entryOf(caller, movie)).toBe("dropped");
  });

  it("changes who can see a title without touching its rating", async () => {
    const { caller } = await signedInAs("Ada");
    await caller.ratings.save({ target: { mediaId: movie }, value: 30 });
    await caller.library.save({ mediaId: movie, status: "finished", visibility: "private" });
    expect(await db.$count(ratings)).toBe(1);
  });

  it("only lets a title that isn't out yet be wanted", async () => {
    const { caller } = await signedInAs("Ada");
    const [added] = await db
      .insert(media)
      .values({ type: "game", title: "Later", releaseDate: day(30) })
      .returning({ id: media.id });
    const mediaId = added?.id as string;
    const refused = { code: "BAD_REQUEST" };

    for (const status of ["in_progress", "dropped"] as const) {
      await expect(caller.library.save({ mediaId, status })).rejects.toMatchObject(refused);
    }
    await expect(
      caller.library.save({ mediaId, status: "finished", rating: 30 }),
    ).rejects.toMatchObject(refused);
    await expect(caller.ratings.save({ target: { mediaId }, value: 30 })).rejects.toMatchObject(
      refused,
    );
    await expect(
      caller.reviews.save({ target: { mediaId }, rating: 30, body: "Soon." }),
    ).rejects.toMatchObject(refused);
    expect(await caller.library.save({ mediaId, status: "want" })).toMatchObject({
      status: "want",
    });
  });

  it("leaves the rating of a title kept private out of what others see", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    const target = { mediaId: movie };
    await ada.caller.library.save({
      ...target,
      status: "finished",
      visibility: "private",
      rating: 8,
    });
    expect(await grace.caller.ratings.summary({ target })).toEqual({
      average: null,
      count: 0,
      mine: null,
    });
    expect((await ada.caller.ratings.summary({ target })).mine).toBe(8);

    await grace.caller.ratings.save({ target, value: 32 });
    expect(await grace.caller.ratings.summary({ target })).toMatchObject({ average: 32, count: 1 });
    expect((await grace.caller.ratings.distribution({ target }))[4]).toBe(0);
    expect(await grace.caller.ratings.averages({ mediaIds: [movie] })).toEqual([
      { mediaId: movie, average: 32, count: 1 },
    ]);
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

  it("keeps the rating of a finished title until it is only wanted again", async () => {
    const { caller } = await signedInAs("Ada");
    await caller.ratings.save({ target: { mediaId: movie }, value: 30 });

    await expect(caller.ratings.remove({ target: { mediaId: movie } })).rejects.toMatchObject({
      code: "PRECONDITION_FAILED",
    });
    expect(await db.$count(ratings)).toBe(1);

    await caller.library.save({ mediaId: movie, status: "want", deleteVerdict: true });
    expect(await db.$count(ratings)).toBe(0);
    expect(await entryOf(caller, movie)).toBe("want");
  });

  it("keeps the rating and review of a title someone goes back to", async () => {
    const { caller } = await signedInAs("Ada");
    await caller.reviews.save({ target: { mediaId: movie }, rating: 30, body: "Again, soon." });

    expect(await caller.library.save({ mediaId: movie, status: "in_progress" })).toMatchObject({
      status: "in_progress",
      removed: null,
    });
    expect(await db.$count(ratings)).toBe(1);
    expect(await db.$count(reviews)).toBe(1);

    await caller.library.save({ mediaId: movie, status: "finished" });
    expect(await entryOf(caller, movie)).toBe("finished");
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

    expect(
      await caller.ratings.save({ target: { episodeId: aired[0] as string }, value: 32 }),
    ).toMatchObject({ watched: false });
  });

  it("unmarks an episode when its rating is cleared", async () => {
    const { caller } = await signedInAs("Ada");
    await caller.ratings.save({ target: { episodeId: aired[0] as string }, value: 30 });

    await caller.ratings.remove({ target: { episodeId: aired[0] as string } });

    expect(await db.$count(episodeWatches)).toBe(0);
    expect(await db.$count(ratings)).toBe(0);
  });

  it("rates a season, which marks its aired episodes watched and starts the show", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    const target = { seasonId: season };

    expect(await ada.caller.ratings.save({ target, value: 32 })).toEqual({
      finished: false,
      watched: true,
    });
    await grace.caller.ratings.save({ target, value: 24 });

    expect((await ada.caller.library.watchedEpisodes({ mediaId: show })).sort()).toEqual(
      [...aired].sort(),
    );
    expect(await ada.caller.library.watchedEpisodes({ mediaId: show })).not.toContain(upcoming);
    expect(await entryOf(ada.caller, show)).toBe("in_progress");
    expect(await ada.caller.ratings.summary({ target })).toEqual({
      average: 28,
      count: 2,
      mine: 32,
    });
    expect((await ada.caller.ratings.distribution({ target }))[16]).toBe(1);
    expect(await db.$count(ratings)).toBe(0);

    await ada.caller.ratings.save({ target, value: 36 });
    expect((await ada.caller.ratings.summary({ target })).mine).toBe(36);
    expect((await ada.caller.ratings.summary({ target: { mediaId: show } })).count).toBe(0);
  });

  it("unmarks a season's episodes when its rating is cleared, keeping the ones rated", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    await ada.caller.ratings.save({ target: { seasonId: season }, value: 32 });
    await grace.caller.ratings.save({ target: { seasonId: season }, value: 24 });
    await ada.caller.ratings.save({ target: { episodeId: aired[1] as string }, value: 28 });

    expect(await ada.caller.ratings.forSeasons({ mediaId: show })).toEqual([
      { seasonId: season, average: 28, count: 2, mine: 32 },
    ]);

    await ada.caller.ratings.remove({ target: { seasonId: season } });

    expect(await ada.caller.library.watchedEpisodes({ mediaId: show })).toEqual([aired[1]]);
    expect((await ada.caller.ratings.summary({ target: { seasonId: season } })).mine).toBeNull();
    expect((await grace.caller.library.watchedEpisodes({ mediaId: show })).sort()).toEqual(
      [...aired].sort(),
    );
  });

  it("leaves a show's status alone when it is finished or dropped", async () => {
    const { caller } = await signedInAs("Ada");
    await caller.library.save({ mediaId: show, status: "dropped" });

    await caller.ratings.save({ target: { seasonId: season }, value: 30 });

    expect(await entryOf(caller, show)).toBe("dropped");
  });

  it("answers NOT_FOUND for a season that does not exist", async () => {
    const { caller } = await signedInAs("Ada");

    await expect(
      caller.ratings.save({
        target: { seasonId: "0b0e7a52-2d0a-4d3e-9a43-0d6f3f1f6a11" },
        value: 30,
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

    await caller.ratings.save({ target: { episodeId: aired[0] as string }, value: 30 });
    await caller.reviews.save({ target: { mediaId: movie }, rating: 32, body: "Good." });
    const list = await caller.lists.create({ name: "Mine" });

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

    await caller.ratings.save({ target: { mediaId: show }, value: 30 });
    expect(await caller.library.entry({ mediaId: show })).toMatchObject({
      status: "finished",
      visibility: "private",
    });
  });
});
