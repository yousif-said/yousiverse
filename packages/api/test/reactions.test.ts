import { db } from "@yousiverse/db";
import { media, users } from "@yousiverse/db/schema";
import { beforeEach, describe, expect, it } from "vitest";
import { signedInAs } from "./helpers";

type Person = Awaited<ReturnType<typeof signedInAs>>;

async function reviewBy(author: Person, visibility: "public" | "private" = "public") {
  const { mediaId } = await author.caller.library.ensure({ type: "movie", providerId: "603" });
  const target = { mediaId };
  await author.caller.reviews.save({ target, body: "Still holds up.", rating: 36, visibility });
  const { mine } = await author.caller.reviews.list({ target });
  if (!mine) throw new Error("The review was not saved.");
  return { target, reviewId: mine.id };
}

describe("likes and dislikes", () => {
  beforeEach(async () => {
    await db.delete(media);
    await db.delete(users);
  });

  it("counts one choice a person, which they can change or take back", async () => {
    const ada = await signedInAs("Ada");
    const linus = await signedInAs("Linus");
    const grace = await signedInAs("Grace");
    const { target, reviewId } = await reviewBy(ada);
    const seenBy = async (person: Person) =>
      (await person.caller.reviews.list({ target })).others[0];

    await linus.caller.reactions.set({ kind: "review", id: reviewId, liked: true });
    await linus.caller.reactions.set({ kind: "review", id: reviewId, liked: true });
    await grace.caller.reactions.set({ kind: "review", id: reviewId, liked: false });

    expect(await seenBy(linus)).toMatchObject({ likes: 1, dislikes: 1, liked: true });
    expect(await seenBy(grace)).toMatchObject({ likes: 1, dislikes: 1, liked: false });
    expect((await ada.caller.reviews.list({ target })).mine).toMatchObject({
      likes: 1,
      dislikes: 1,
    });

    await linus.caller.reactions.set({ kind: "review", id: reviewId, liked: false });
    await grace.caller.reactions.set({ kind: "review", id: reviewId, liked: null });
    expect(await seenBy(grace)).toMatchObject({ likes: 0, dislikes: 1, liked: null });

    expect((await linus.caller.profiles.export()).likesAndDislikes).toMatchObject([
      { on: "review", liked: false },
    ]);
    expect((await grace.caller.profiles.export()).likesAndDislikes).toEqual([]);
  });

  it("refuses a person's own writing, and a review they cannot read", async () => {
    const ada = await signedInAs("Ada");
    const linus = await signedInAs("Linus");
    const { reviewId } = await reviewBy(ada, "private");

    await expect(
      ada.caller.reactions.set({ kind: "review", id: reviewId, liked: true }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(
      linus.caller.reactions.set({ kind: "review", id: reviewId, liked: true }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("covers replies under a review, hidden across a block", async () => {
    const ada = await signedInAs("Ada");
    const linus = await signedInAs("Linus");
    const grace = await signedInAs("Grace");
    const { reviewId } = await reviewBy(ada);
    await linus.caller.reviews.reply({ reviewId, body: "Agreed." });
    const [reply] = await grace.caller.reviews.replies({ reviewId });
    if (!reply) throw new Error("The reply was not saved.");

    await grace.caller.reactions.set({ kind: "reply", id: reply.id, liked: true });
    expect(await ada.caller.reviews.replies({ reviewId })).toMatchObject([
      { likes: 1, dislikes: 0, liked: null },
    ]);

    await linus.caller.safety.block({ username: "ada" });
    await expect(
      ada.caller.reactions.set({ kind: "reply", id: reply.id, liked: false }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("covers a club's discussions and their posts, for members only", async () => {
    const ada = await signedInAs("Ada");
    const linus = await signedInAs("Linus");
    const visitor = await signedInAs("Visitor");
    const { id: clubId } = await ada.caller.clubs.create({
      name: "Slow Readers",
      access: "public",
      mediaTypes: ["book"],
    });
    await linus.caller.clubs.join({ id: clubId });
    const thread = await ada.caller.discussions.start({ clubId, title: "One", body: "Thoughts?" });
    const post = await linus.caller.discussions.reply({ threadId: thread.id, body: "Loved it." });

    await linus.caller.reactions.set({ kind: "discussion", id: thread.id, liked: true });
    await ada.caller.reactions.set({ kind: "post", id: post.id, liked: false });
    await expect(
      visitor.caller.reactions.set({ kind: "discussion", id: thread.id, liked: true }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    expect(await linus.caller.discussions.get({ id: thread.id })).toMatchObject({
      likes: 1,
      dislikes: 0,
      liked: true,
      mine: false,
      replies: [{ likes: 0, dislikes: 1, liked: null, mine: true }],
    });
  });

  it("tells a writer about new likes, how many and never whose, until they are seen", async () => {
    const ada = await signedInAs("Ada");
    const linus = await signedInAs("Linus");
    const grace = await signedInAs("Grace");
    const { reviewId } = await reviewBy(ada);
    const { id: clubId } = await ada.caller.clubs.create({
      name: "Slow Readers",
      access: "public",
      mediaTypes: ["book"],
    });
    await linus.caller.clubs.join({ id: clubId });
    const thread = await ada.caller.discussions.start({ clubId, title: "One", body: "Thoughts?" });

    await linus.caller.reactions.set({ kind: "review", id: reviewId, liked: true });
    await grace.caller.reactions.set({ kind: "review", id: reviewId, liked: false });
    await linus.caller.reactions.set({ kind: "discussion", id: thread.id, liked: true });

    expect((await ada.caller.home.shell()).newLikes).toBe(2);
    expect((await linus.caller.home.shell()).newLikes).toBe(0);
    const news = await ada.caller.reactions.news();
    expect(news).toHaveLength(2);
    expect(news).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "review", title: "The Matrix", likes: 1, newLikes: 1 }),
        expect.objectContaining({ kind: "discussion", threadTitle: "One", likes: 1, newLikes: 1 }),
      ]),
    );
    expect(JSON.stringify(news)).not.toMatch(/linus|grace/i);
    expect((await ada.caller.home.summary()).newLikes).toHaveLength(2);

    await ada.caller.reactions.markSeen();
    await linus.caller.reactions.set({ kind: "review", id: reviewId, liked: true });
    expect((await ada.caller.home.shell()).newLikes).toBe(0);
    expect(await ada.caller.reactions.news()).toEqual(
      expect.arrayContaining([expect.objectContaining({ kind: "review", newLikes: 0 })]),
    );

    await grace.caller.reactions.set({ kind: "review", id: reviewId, liked: true });
    expect((await ada.caller.home.shell()).newLikes).toBe(1);

    await ada.caller.safety.block({ username: "grace" });
    expect((await ada.caller.home.shell()).newLikes).toBe(0);
  });
});
