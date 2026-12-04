import { db } from "@yousiverse/db";
import { libraryEntries, media, users } from "@yousiverse/db/schema";
import { beforeEach, describe, expect, it } from "vitest";
import { anonymous, signedInAs } from "./helpers";

async function addTitles() {
  const [matrix, hades, dune] = await db
    .insert(media)
    .values([
      { type: "movie", title: "The Matrix", provider: "tmdb", providerId: "603" },
      { type: "game", title: "Hades", provider: "igdb", providerId: "113112" },
      { type: "book", title: "Dune", provider: "open_library", providerId: "OL893414W" },
    ])
    .returning({ id: media.id });
  if (!matrix || !hades || !dune) throw new Error("Titles were not created.");
  return { matrix: matrix.id, hades: hades.id, dune: dune.id };
}

describe("library", () => {
  let titles: Awaited<ReturnType<typeof addTitles>>;

  beforeEach(async () => {
    await db.delete(users);
    await db.delete(media);
    titles = await addTitles();
  });

  it("requires signing in", async () => {
    await expect(anonymous.library.list()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(
      anonymous.library.save({ mediaId: titles.matrix, status: "want" }),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("adds a title as public by default", async () => {
    const { caller } = await signedInAs("Ada");

    await caller.library.save({ mediaId: titles.matrix, status: "want" });

    expect(await caller.library.entry({ mediaId: titles.matrix })).toEqual({
      status: "want",
      visibility: "public",
      progress: null,
    });
  });

  it("has no entry for a title that was never added", async () => {
    const { caller } = await signedInAs("Ada");

    expect(await caller.library.entry({ mediaId: titles.matrix })).toBeNull();
  });

  it("changes the status of a title without adding it twice or changing who can see it", async () => {
    const { caller } = await signedInAs("Ada");
    await caller.library.save({ mediaId: titles.matrix, status: "want", visibility: "private" });

    await caller.library.save({ mediaId: titles.matrix, status: "finished", rating: 30 });

    expect((await caller.library.list()).entries).toMatchObject([
      { title: "The Matrix", status: "finished", visibility: "private" },
    ]);
  });

  it("rejects a status that does not exist", async () => {
    const { caller } = await signedInAs("Ada");

    await expect(
      // @ts-expect-error "on_hold" is deliberately not a status
      caller.library.save({ mediaId: titles.matrix, status: "on_hold" }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("refuses to add a title that is not in the catalog", async () => {
    const { caller } = await signedInAs("Ada");

    await expect(
      caller.library.save({ mediaId: "00000000-0000-4000-8000-000000000000", status: "want" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("removes a title", async () => {
    const { caller } = await signedInAs("Ada");
    await caller.library.save({ mediaId: titles.matrix, status: "want" });

    await caller.library.remove({ mediaId: titles.matrix });

    expect((await caller.library.list()).entries).toEqual([]);
  });

  it("takes the title's rating with it, and puts both back as they were", async () => {
    const { caller } = await signedInAs("Ada");
    const { matrix: mediaId } = titles;
    const target = { mediaId };
    await caller.library.save({ mediaId, status: "finished", rating: 34 });

    const removed = await caller.library.remove({ mediaId });
    expect(removed).toEqual({
      status: "finished",
      visibility: "public",
      finishedAt: expect.any(Date),
      rating: 34,
      review: null,
    });
    expect((await caller.ratings.summary({ target })).mine).toBeNull();
    expect(await caller.library.remove({ mediaId })).toBeNull();

    if (!removed) throw new Error("Nothing was removed.");
    await caller.library.restore({ mediaId, ...removed });
    expect(await caller.library.entry({ mediaId })).toMatchObject({ status: "finished" });
    expect((await caller.ratings.summary({ target })).mine).toBe(34);
  });

  it("keeps the day a title was finished, while it stays finished", async () => {
    const { caller } = await signedInAs("Ada");
    const { matrix: mediaId } = titles;
    const finishedAt = async () =>
      (await db.select({ at: libraryEntries.finishedAt }).from(libraryEntries))[0]?.at;

    await caller.library.save({ mediaId, status: "in_progress" });
    expect(await finishedAt()).toBeNull();

    await caller.ratings.save({ target: { mediaId }, value: 30 });
    const first = await finishedAt();
    expect(first).toBeInstanceOf(Date);
    // Saving it as finished again, to change who sees it, does not move the day.
    await caller.library.save({ mediaId, status: "finished", visibility: "private" });
    expect(await finishedAt()).toEqual(first);

    await caller.library.save({ mediaId, status: "dropped" });
    expect(await finishedAt()).toBeNull();
  });

  it("deletes a review with the title only when told to, and can put it back", async () => {
    const { caller } = await signedInAs("Ada");
    const { matrix: mediaId } = titles;
    const target = { mediaId };
    await caller.reviews.save({ target, body: "Whoa.", visibility: "friends", rating: 36 });

    await expect(caller.library.remove({ mediaId })).rejects.toMatchObject({ code: "CONFLICT" });
    expect((await caller.reviews.list({ target })).mine).toMatchObject({ body: "Whoa." });
    expect(await caller.library.entry({ mediaId })).toMatchObject({ status: "finished" });

    const removed = await caller.library.remove({ mediaId, deleteReview: true });
    expect((await caller.reviews.list({ target })).mine).toBeNull();
    if (!removed) throw new Error("Nothing was removed.");
    await caller.library.restore({ mediaId, ...removed });
    expect((await caller.reviews.list({ target })).mine).toMatchObject({
      body: "Whoa.",
      visibility: "friends",
      rating: 36,
    });
  });

  it("keeps a rating only with a finished or dropped title", async () => {
    const { caller } = await signedInAs("Ada");

    await caller.library.save({ mediaId: titles.hades, status: "dropped", rating: 12 });
    await expect(
      caller.library.save({ mediaId: titles.dune, status: "want", rating: 12 }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("filters by media type and by status", async () => {
    const { caller } = await signedInAs("Ada");
    await caller.library.save({ mediaId: titles.matrix, status: "finished", rating: 30 });
    await caller.library.save({ mediaId: titles.hades, status: "in_progress" });
    await caller.library.save({ mediaId: titles.dune, status: "finished", rating: 30 });

    const titlesOf = (list: { entries: { title: string }[] }) =>
      list.entries.map((entry) => entry.title).sort();
    expect(titlesOf(await caller.library.list())).toEqual(["Dune", "Hades", "The Matrix"]);
    expect(titlesOf(await caller.library.list({ type: "game" }))).toEqual(["Hades"]);
    expect(titlesOf(await caller.library.list({ status: "finished" }))).toEqual([
      "Dune",
      "The Matrix",
    ]);
    expect((await caller.library.list({ type: "book", status: "dropped" })).entries).toEqual([]);
  });

  it("keeps each person's library separate", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    await ada.caller.library.save({ mediaId: titles.matrix, status: "finished", rating: 30 });
    await grace.caller.library.save({ mediaId: titles.matrix, status: "dropped" });

    await grace.caller.library.remove({ mediaId: titles.matrix });

    expect((await grace.caller.library.list()).entries).toEqual([]);
    expect(await grace.caller.library.entry({ mediaId: titles.matrix })).toBeNull();
    expect((await ada.caller.library.list()).entries).toMatchObject([
      { title: "The Matrix", status: "finished" },
    ]);
  });

  it("returns the first few titles of each status, in order, and counts them all", async () => {
    const { caller, user } = await signedInAs("Ada");
    const titles = await db
      .insert(media)
      .values(
        Array.from({ length: 7 }, (_, index) => ({
          type: "movie" as const,
          title: `Film ${index + 1}`,
          provider: "tmdb" as const,
          providerId: String(700_000 + index),
        })),
      )
      .returning({ id: media.id });
    await db.insert(libraryEntries).values(
      titles.map(({ id }, index) => ({
        userId: user.id,
        mediaId: id,
        status: index < 5 ? ("finished" as const) : ("want" as const),
      })),
    );

    const { entries, counts, more } = await caller.library.list({ sort: "title", perStatus: 3 });

    expect(more).toEqual(["finished"]);
    expect((await caller.library.list({ perStatus: 5 })).more).toEqual([]);

    expect(entries.map((entry) => `${entry.status}: ${entry.title}`)).toEqual([
      "finished: Film 1",
      "finished: Film 2",
      "finished: Film 3",
      "want: Film 6",
      "want: Film 7",
    ]);
    expect(counts).toEqual(
      expect.arrayContaining([
        { type: "movie", status: "finished", count: 5 },
        { type: "movie", status: "want", count: 2 },
      ]),
    );
  });
});
