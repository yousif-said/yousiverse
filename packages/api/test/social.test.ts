import { db } from "@yousiverse/db";
import { media, reports, reviewReplies, users } from "@yousiverse/db/schema";
import { beforeEach, describe, expect, it } from "vitest";
import { anonymous, signedInAs } from "./helpers";

type Person = Awaited<ReturnType<typeof signedInAs>>;

let ada: Person;
let grace: Person;
let linus: Person;
let mediaId: string;

const befriend = async (one: Person, other: Person) => {
  await one.caller.follows.follow({ username: other.user.name.toLowerCase() });
  await other.caller.follows.follow({ username: one.user.name.toLowerCase() });
};

/** Grace's review of the title, as Ada is given it. */
const gracesReview = async (reader: Person) => {
  const { others } = await reader.caller.reviews.list({ target: { mediaId } });
  const review = others.find((each) => each.author === "grace");
  if (!review) throw new Error("Grace's review is not shown");
  return review;
};

beforeEach(async () => {
  await db.delete(users);
  await db.delete(media);
  await db.delete(reports);
  [ada, grace, linus] = await Promise.all([
    signedInAs("Ada"),
    signedInAs("Grace"),
    signedInAs("Linus"),
  ]);
  const [title] = await db
    .insert(media)
    .values({ type: "movie", title: "The Matrix", provider: "tmdb", providerId: "603" })
    .returning({ id: media.id });
  mediaId = title?.id ?? "";
});

describe("spoilers", () => {
  it("keeps a spoiler's words back until the reader has finished the title", async () => {
    await grace.caller.reviews.save({
      target: { mediaId },
      rating: 32,
      body: "He was the one all along.",
      spoiler: true,
    });

    expect(await gracesReview(ada)).toMatchObject({ spoiler: true, kept: true });
    // Wanting it is not having seen it.
    await ada.caller.library.save({ mediaId, status: "want" });
    expect((await gracesReview(ada)).kept).toBe(true);
    await ada.caller.ratings.save({ target: { mediaId }, value: 30 });
    expect(await gracesReview(ada)).toMatchObject({ spoiler: true, kept: false });

    // Its author is never kept from their own words.
    const { mine } = await grace.caller.reviews.list({ target: { mediaId } });
    expect(mine).toMatchObject({ spoiler: true });
    const [onProfile] = await grace.caller.profiles.reviews({ username: "grace" });
    expect(onProfile).toMatchObject({ spoiler: true, kept: false });
    const [toLinus] = await linus.caller.profiles.reviews({ username: "grace" });
    expect(toLinus).toMatchObject({ spoiler: true, kept: true });
  });

  it("keeps the mark when a review is edited without saying, and takes it off when told", async () => {
    const target = { mediaId };
    await grace.caller.reviews.save({ target, rating: 32, body: "First.", spoiler: true });
    await grace.caller.reviews.save({ target, body: "Second." });
    expect((await gracesReview(ada)).spoiler).toBe(true);
    await grace.caller.reviews.save({ target, body: "Third.", spoiler: false });
    expect(await gracesReview(ada)).toMatchObject({ spoiler: false, kept: false });
  });
});

describe("review replies", () => {
  let reviewId: string;

  beforeEach(async () => {
    await grace.caller.reviews.save({ target: { mediaId }, rating: 32, body: "Loved it." });
    reviewId = (await gracesReview(ada)).id;
  });

  it("lets anyone who can read a review reply, and shows the replies oldest first", async () => {
    await ada.caller.reviews.reply({ reviewId, body: "  Same here.  " });
    await grace.caller.reviews.reply({ reviewId, body: "Glad to hear it." });

    const replies = await linus.caller.reviews.replies({ reviewId });
    expect(replies.map(({ author, body }) => ({ author, body }))).toEqual([
      { author: "ada", body: "Same here." },
      { author: "grace", body: "Glad to hear it." },
    ]);
    expect(replies.every((reply) => !reply.mine && !reply.canDelete)).toBe(true);
    expect((await gracesReview(linus)).replies).toBe(2);
    const { mine } = await grace.caller.reviews.list({ target: { mediaId } });
    expect(mine?.replies).toBe(2);

    await expect(anonymous.reviews.replies({ reviewId })).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    await expect(ada.caller.reviews.reply({ reviewId, body: "   " })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
  });

  it("answers not found for a review the person may not read", async () => {
    await grace.caller.reviews.save({
      target: { mediaId },
      body: "Loved it.",
      visibility: "friends",
    });
    await expect(ada.caller.reviews.replies({ reviewId })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(ada.caller.reviews.reply({ reviewId, body: "Hi" })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });

    await befriend(ada, grace);
    await ada.caller.reviews.reply({ reviewId, body: "Now I can." });
    expect(await grace.caller.reviews.replies({ reviewId })).toHaveLength(1);

    // Private: only its author.
    await grace.caller.reviews.save({
      target: { mediaId },
      body: "Loved it.",
      visibility: "private",
    });
    await expect(ada.caller.reviews.replies({ reviewId })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    expect(await grace.caller.reviews.replies({ reviewId })).toHaveLength(1);
  });

  it("hides two people's replies from each other once either blocks the other", async () => {
    await ada.caller.reviews.reply({ reviewId, body: "From Ada." });
    await linus.caller.reviews.reply({ reviewId, body: "From Linus." });
    await linus.caller.safety.block({ username: "ada" });

    const toAda = await ada.caller.reviews.replies({ reviewId });
    expect(toAda.map((reply) => reply.author)).toEqual(["ada"]);
    const toLinus = await linus.caller.reviews.replies({ reviewId });
    expect(toLinus.map((reply) => reply.author)).toEqual(["linus"]);
    expect((await gracesReview(ada)).replies).toBe(1);
    expect(await grace.caller.reviews.replies({ reviewId })).toHaveLength(2);

    // Blocked by the review's author: the review itself is gone for them.
    await grace.caller.safety.block({ username: "ada" });
    await expect(ada.caller.reviews.reply({ reviewId, body: "Still here?" })).rejects.toMatchObject(
      {
        code: "NOT_FOUND",
      },
    );
  });

  it("lets a reply's writer and the review's author delete it, and nobody else", async () => {
    await ada.caller.reviews.reply({ reviewId, body: "One." });
    await ada.caller.reviews.reply({ reviewId, body: "Two." });
    const [one, two] = await grace.caller.reviews.replies({ reviewId });
    expect(one).toMatchObject({ mine: false, canDelete: true });
    expect((await ada.caller.reviews.replies({ reviewId }))[0]).toMatchObject({
      mine: true,
      canDelete: true,
    });

    await expect(linus.caller.reviews.removeReply({ id: one?.id ?? "" })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await grace.caller.reviews.removeReply({ id: one?.id ?? "" });
    await ada.caller.reviews.removeReply({ id: two?.id ?? "" });
    expect(await grace.caller.reviews.replies({ reviewId })).toEqual([]);
  });

  it("goes when its review is deleted", async () => {
    await ada.caller.reviews.reply({ reviewId, body: "One." });
    await grace.caller.library.remove({ mediaId, deleteReview: true });
    expect(await db.select().from(reviewReplies)).toEqual([]);
  });

  it("tells the review's author about replies by others, until they have looked", async () => {
    await ada.caller.reviews.reply({ reviewId, body: "Same here." });
    await grace.caller.reviews.reply({ reviewId, body: "Thanks." });

    expect((await grace.caller.home.shell()).newReplies).toBe(1);
    expect((await ada.caller.home.shell()).newReplies).toBe(0);
    const news = await grace.caller.reviews.replyNews();
    expect(news).toMatchObject([
      { author: "ada", body: "Same here.", isNew: true, title: "The Matrix", providerId: "603" },
    ]);
    expect((await grace.caller.home.summary()).newReplies).toHaveLength(1);

    await grace.caller.reviews.markRepliesSeen();
    expect((await grace.caller.home.shell()).newReplies).toBe(0);
    expect(await grace.caller.reviews.replyNews()).toMatchObject([{ isNew: false }]);

    await ada.caller.reviews.reply({ reviewId, body: "Again." });
    await grace.caller.safety.block({ username: "ada" });
    expect((await grace.caller.home.shell()).newReplies).toBe(0);
    expect(await grace.caller.reviews.replyNews()).toEqual([]);
  });

  it("can be reported, and removed by a reviewer", async () => {
    await ada.caller.reviews.reply({ reviewId, body: "Something unkind." });
    const [reply] = await linus.caller.reviews.replies({ reviewId });
    const replyId = reply?.id ?? "";

    await expect(
      ada.caller.safety.report({ subject: "reply", replyId, reason: "Mine" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await linus.caller.safety.report({ subject: "reply", replyId, reason: "Unkind" });
    expect(await db.select().from(reports)).toMatchObject([
      {
        subject: "reply",
        replyId,
        reviewId,
        quoted: "Something unkind.",
        aboutUserId: ada.user.id,
      },
    ]);

    // "Reviewer" signs in with the owner's address in tests.
    const { caller: asOwner } = await signedInAs("Reviewer");
    const [listed] = await asOwner.safety.reports();
    expect(listed).toMatchObject({ subject: "reply", replyId, about: "ada", title: "The Matrix" });
    // Asking to delete the review does nothing for a report about a reply under it.
    await asOwner.safety.resolve({ id: listed?.id ?? "", removeReview: true, removeReply: true });
    expect(await grace.caller.reviews.replies({ reviewId })).toEqual([]);
    expect((await grace.caller.reviews.list({ target: { mediaId } })).mine).not.toBeNull();
    expect(await asOwner.safety.reports()).toMatchObject([
      { replyId: null, resolvedAt: expect.any(Date) },
    ]);
  });
});

describe("recommending a title to a friend", () => {
  beforeEach(async () => {
    await befriend(ada, grace);
  });

  it("goes to friends only, once each, with a note", async () => {
    await expect(
      ada.caller.recommend.send({ mediaId, usernames: ["linus"] }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      ada.caller.recommend.send({ mediaId, usernames: ["grace", "linus"] }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(await grace.caller.recommend.received()).toEqual([]);
    await expect(anonymous.recommend.send({ mediaId, usernames: ["grace"] })).rejects.toMatchObject(
      { code: "UNAUTHORIZED" },
    );

    expect(
      await ada.caller.recommend.send({
        mediaId,
        usernames: ["Grace"],
        note: " You will love it. ",
      }),
    ).toEqual({ sent: 1 });
    expect(await ada.caller.recommend.send({ mediaId, usernames: ["grace"] })).toEqual({ sent: 0 });
    expect(await ada.caller.recommend.sentFor({ mediaId })).toEqual(["grace"]);

    expect(await grace.caller.recommend.received()).toMatchObject([
      {
        from: "ada",
        note: "You will love it.",
        isNew: true,
        status: null,
        title: "The Matrix",
        providerId: "603",
      },
    ]);
    // What was sent to Grace is nobody else's to read.
    expect(await linus.caller.recommend.received()).toEqual([]);
    expect(await ada.caller.recommend.received()).toEqual([]);
  });

  it("counts as new until seen, shows the friend's own status, and can be dismissed and put back", async () => {
    await ada.caller.recommend.send({ mediaId, usernames: ["grace"] });
    expect((await grace.caller.home.shell()).newRecommendations).toBe(1);
    expect((await grace.caller.home.summary()).newRecommendations).toHaveLength(1);

    await grace.caller.recommend.markSeen();
    expect((await grace.caller.home.shell()).newRecommendations).toBe(0);
    await grace.caller.library.save({ mediaId, status: "want" });
    const [received] = await grace.caller.recommend.received();
    expect(received).toMatchObject({ isNew: false, status: "want" });

    // Only the person it was sent to can dismiss it.
    await ada.caller.recommend.dismiss({ ids: [received?.id ?? ""] });
    expect(await grace.caller.recommend.received()).toHaveLength(1);
    await grace.caller.recommend.dismiss({ ids: [received?.id ?? ""] });
    expect(await grace.caller.recommend.received()).toEqual([]);
    await grace.caller.recommend.restore({ id: received?.id ?? "" });
    expect(await grace.caller.recommend.received()).toHaveLength(1);
  });

  it("shows nothing from someone blocked since", async () => {
    await ada.caller.recommend.send({ mediaId, usernames: ["grace"] });
    await grace.caller.safety.block({ username: "ada" });
    expect(await grace.caller.recommend.received()).toEqual([]);
    expect((await grace.caller.home.shell()).newRecommendations).toBe(0);
  });
});

describe("a club's current pick", () => {
  let clubId: string;

  beforeEach(async () => {
    const club = await ada.caller.clubs.create({
      name: "Film club",
      access: "public",
      mediaTypes: ["movie"],
    });
    clubId = club.id;
    await grace.caller.clubs.join({ id: clubId });
    await ada.caller.clubs.addPick({ id: clubId, mediaId });
  });

  it("is set and cleared by the admin only, and must be one of the club's picks", async () => {
    expect(await grace.caller.clubs.currentPick({ id: clubId })).toBeNull();
    await expect(grace.caller.clubs.setCurrentPick({ id: clubId, mediaId })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(
      ada.caller.clubs.setCurrentPick({ id: clubId, mediaId: crypto.randomUUID() }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    await ada.caller.clubs.setCurrentPick({ id: clubId, mediaId });
    expect(await grace.caller.clubs.currentPick({ id: clubId })).toMatchObject({
      title: "The Matrix",
      clubRating: null,
      ratings: [],
      discussion: null,
    });
    expect((await grace.caller.clubs.picks({ id: clubId }))[0]).toMatchObject({ isCurrent: true });
    const [tile] = await grace.caller.clubs.mine();
    expect(tile).toMatchObject({ currentPick: "The Matrix" });

    await ada.caller.clubs.setCurrentPick({ id: clubId, mediaId: null });
    expect(await grace.caller.clubs.currentPick({ id: clubId })).toBeNull();

    // Removing the pick leaves the club with no current one.
    await ada.caller.clubs.setCurrentPick({ id: clubId, mediaId });
    await ada.caller.clubs.removePick({ id: clubId, mediaId });
    expect(await grace.caller.clubs.currentPick({ id: clubId })).toBeNull();
  });

  it("shows members' ratings only where each member lets the viewer see them", async () => {
    await linus.caller.clubs.join({ id: clubId });
    await ada.caller.clubs.setCurrentPick({ id: clubId, mediaId });
    await ada.caller.ratings.save({ target: { mediaId }, value: 36 });
    await grace.caller.library.save({
      mediaId,
      status: "finished",
      rating: 28,
      visibility: "private",
    });
    // Someone outside the club has rated it too, and does not count.
    const outsider = await signedInAs("Margaret");
    await outsider.caller.ratings.save({ target: { mediaId }, value: 4 });

    const toLinus = await linus.caller.clubs.currentPick({ id: clubId });
    // The average covers every member, as the list of picks does; the names do not.
    expect(toLinus?.clubRating).toEqual({ average: 32, count: 2 });
    expect(toLinus?.ratings).toMatchObject([{ username: "ada", value: 36, isViewer: false }]);
    const toGrace = await grace.caller.clubs.currentPick({ id: clubId });
    expect(toGrace?.ratings).toMatchObject([
      { username: "ada", value: 36 },
      { username: "grace", value: 28, isViewer: true },
    ]);
  });

  it("names the club's latest discussion about it", async () => {
    await ada.caller.clubs.setCurrentPick({ id: clubId, mediaId });
    const thread = await grace.caller.discussions.start({
      clubId,
      title: "That ending",
      body: "Let's talk.",
      mediaId,
    });
    expect((await ada.caller.clubs.currentPick({ id: clubId }))?.discussion).toMatchObject({
      id: thread.id,
      title: "That ending",
    });
  });

  it("is hidden with an invite-only club from people outside it", async () => {
    await ada.caller.clubs.update({
      id: clubId,
      name: "Film club",
      access: "invite_only",
      mediaTypes: ["movie"],
    });
    await ada.caller.clubs.setCurrentPick({ id: clubId, mediaId });
    await expect(linus.caller.clubs.currentPick({ id: clubId })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("tells the other members, until they look at their club news", async () => {
    await ada.caller.clubs.setCurrentPick({ id: clubId, mediaId });

    expect(await ada.caller.clubs.pickNews()).toEqual([]);
    expect((await ada.caller.home.shell()).newClubPosts).toBe(0);
    expect(await linus.caller.clubs.pickNews()).toEqual([]);
    expect(await grace.caller.clubs.pickNews()).toMatchObject([
      { title: "The Matrix", isNew: true, club: { id: clubId, name: "Film club" } },
    ]);
    expect((await grace.caller.home.shell()).newClubPosts).toBe(1);
    expect((await grace.caller.home.summary()).newCurrentPicks).toHaveLength(1);

    await grace.caller.discussions.markSeen();
    expect(await grace.caller.clubs.pickNews()).toMatchObject([{ isNew: false }]);
    expect((await grace.caller.home.shell()).newClubPosts).toBe(0);
  });
});
