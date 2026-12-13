import { db } from "@yousiverse/db";
import { follows, media, profiles, reports, reviews, users } from "@yousiverse/db/schema";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { anonymous, signedIn, signedInAs } from "./helpers";

type Person = Awaited<ReturnType<typeof signedInAs>>;

let ada: Person;
let grace: Person;
let linus: Person;
let mediaId: string;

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

describe("blocking", () => {
  it("requires signing in, and refuses blocking yourself", async () => {
    await expect(anonymous.safety.block({ username: "ada" })).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    await expect(ada.caller.safety.block({ username: "ada" })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
  });

  it("ends the follows between the two, and stops either following the other again", async () => {
    await ada.caller.follows.follow({ username: "grace" });
    await grace.caller.follows.follow({ username: "ada" });
    await linus.caller.follows.follow({ username: "grace" });

    await ada.caller.safety.block({ username: "grace" });
    await ada.caller.safety.block({ username: "grace" });

    expect(await db.select({ followerId: follows.followerId }).from(follows)).toEqual([
      { followerId: linus.user.id },
    ]);
    for (const [who, other] of [
      [ada, "grace"],
      [grace, "ada"],
    ] as const) {
      await expect(who.caller.follows.follow({ username: other })).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
    }
    expect(await ada.caller.safety.blocked()).toEqual([
      { username: "grace", name: "Grace", picture: null },
    ]);
    expect(await grace.caller.safety.blocked()).toEqual([]);
  });

  it("hides each from the other: profile, library, reviews, lists, and search", async () => {
    for (const person of [ada, grace]) {
      await person.caller.library.save({ mediaId, status: "finished", rating: 30 });
      await person.caller.reviews.save({ target: { mediaId }, body: `By ${person.user.name}` });
    }
    const list = await grace.caller.lists.create({ name: "Grace's list", description: "" });
    await ada.caller.safety.block({ username: "grace" });

    for (const [who, other] of [
      [ada, "grace"],
      [grace, "ada"],
    ] as const) {
      await expect(who.caller.profiles.get({ username: other })).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
      await expect(who.caller.profiles.library({ username: other })).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
      await expect(who.caller.follows.followers({ username: other })).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
      expect(await who.caller.profiles.search({ query: other })).toEqual([]);
      expect((await who.caller.reviews.list({ target: { mediaId } })).others).toEqual([]);
    }
    await expect(ada.caller.lists.get({ id: list.id })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });

    // Nobody else is affected, and the blocked person is not told anything.
    expect(await linus.caller.profiles.get({ username: "grace" })).toMatchObject({
      username: "grace",
    });
    expect((await linus.caller.reviews.list({ target: { mediaId } })).others).toHaveLength(2);
    // Nor is either named to the other among someone else's followers.
    for (const person of [ada, grace]) await person.caller.follows.follow({ username: "linus" });
    expect(await ada.caller.follows.followers({ username: "linus" })).toEqual({
      people: [expect.objectContaining({ username: "ada" })],
      unnamed: 0,
    });
    expect(await signedIn.lists.get({ id: list.id })).toMatchObject({ name: "Grace's list" });
  });

  it("can be lifted by whoever made it, and only by them", async () => {
    await ada.caller.safety.block({ username: "grace" });

    await grace.caller.safety.unblock({ username: "ada" });
    await expect(grace.caller.profiles.get({ username: "ada" })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });

    await ada.caller.safety.unblock({ username: "grace" });
    expect(await grace.caller.profiles.get({ username: "ada" })).toMatchObject({ username: "ada" });
    expect(await ada.caller.safety.blocked()).toEqual([]);
  });
});

describe("reports and reviewers", () => {
  // ADMIN_EMAILS names reviewer@example.com in tests: that person is the owner.
  const owner = () => signedInAs("Reviewer");

  it("takes a report about a person or a review from anyone signed in, but not about themselves", async () => {
    await grace.caller.reviews.save({ target: { mediaId }, rating: 32, body: "Spoilers ahead" });
    const [review] = await db.select({ id: reviews.id }).from(reviews);
    const reviewId = review?.id ?? "";

    await ada.caller.safety.report({ subject: "person", username: "grace", reason: " Rude. " });
    await ada.caller.safety.report({ subject: "review", reviewId, reason: "Spoils the ending" });

    await expect(
      anonymous.safety.report({ subject: "person", username: "grace", reason: "x" }),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(
      ada.caller.safety.report({ subject: "person", username: "ada", reason: "x" }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(
      grace.caller.safety.report({ subject: "review", reviewId, reason: "x" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(await db.$count(reports)).toBe(2);
  });

  it("lets the owner, and nobody else, fail the server on purpose to test error reports", async () => {
    const { caller: asOwner } = await owner();

    await expect(ada.caller.safety.failOnPurpose()).rejects.toMatchObject({ code: "FORBIDDEN" });
    // An ordinary thrown error, which is what reaches the reports as a fault.
    await expect(asOwner.safety.failOnPurpose()).rejects.toMatchObject({
      code: "INTERNAL_SERVER_ERROR",
    });
  });

  it("shows reports to the owner and to reviewers the owner chose, and to nobody else", async () => {
    const { caller: asOwner } = await owner();
    await ada.caller.safety.report({ subject: "person", username: "grace", reason: "Rude." });

    await expect(linus.caller.safety.reports()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      linus.caller.safety.setRole({ username: "linus", role: "reviewer" }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(await linus.caller.home.shell()).toMatchObject({ isReviewer: false, isOwner: false });
    expect(await asOwner.home.shell()).toMatchObject({ isReviewer: true, isOwner: true });

    await asOwner.safety.setRole({ username: "linus", role: "reviewer" });

    expect(await asOwner.safety.reviewers()).toEqual([
      { username: "linus", name: "Linus", picture: null },
    ]);
    expect(await linus.caller.home.shell()).toMatchObject({ isReviewer: true, isOwner: false });
    expect(await linus.caller.links.canReview()).toBe(true);
    expect(await linus.caller.safety.reports()).toMatchObject([
      { subject: "person", about: "grace", reporter: "ada", reason: "Rude.", resolvedAt: null },
    ]);
    // A reviewer cannot choose reviewers.
    await expect(linus.caller.safety.reviewers()).rejects.toMatchObject({ code: "FORBIDDEN" });

    await asOwner.safety.setRole({ username: "linus", role: "member" });
    await expect(linus.caller.safety.reports()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("closes a report, removing the review when asked, and keeps the review's words", async () => {
    const { caller: asOwner } = await owner();
    await grace.caller.reviews.save({ target: { mediaId }, rating: 32, body: "Spoilers ahead" });
    const [review] = await db.select({ id: reviews.id }).from(reviews);
    const reviewId = review?.id ?? "";
    await ada.caller.safety.report({ subject: "review", reviewId, reason: "Spoils it" });
    await linus.caller.safety.report({ subject: "review", reviewId, reason: "Spoils it too" });
    expect(await asOwner.safety.openReports()).toBe(2);

    const [first] = await asOwner.safety.reports();
    expect(first).toMatchObject({
      subject: "review",
      about: "grace",
      quoted: "Spoilers ahead",
      title: "The Matrix",
      titleProviderId: "603",
    });
    await asOwner.safety.resolve({ id: first?.id ?? "", removeReview: true });

    expect(await db.$count(reviews)).toBe(0);
    expect(await asOwner.safety.openReports()).toBe(0);
    expect(await asOwner.safety.reports()).toMatchObject([
      { quoted: "Spoilers ahead", reviewId: null, resolvedAt: expect.any(Date) },
      { quoted: "Spoilers ahead", reviewId: null, resolvedAt: expect.any(Date) },
    ]);
  });

  it("keeps a report when the person it is about deletes their account", async () => {
    const { caller: asOwner } = await owner();
    await ada.caller.safety.report({ subject: "person", username: "grace", reason: "Rude." });

    await grace.caller.profiles.deleteAccount();

    expect(await asOwner.safety.reports()).toMatchObject([{ about: null, reason: "Rude." }]);
    expect(await db.$count(profiles, eq(profiles.username, "grace"))).toBe(0);
  });
});

describe("profiles.export", () => {
  it("gives a person everything of theirs and nothing of anyone else's", async () => {
    await ada.caller.library.save({ mediaId, status: "finished", rating: 30 });
    await ada.caller.ratings.save({ target: { mediaId }, value: 34 });
    await ada.caller.reviews.save({ target: { mediaId }, body: "Still holds up." });
    const list = await ada.caller.lists.create({ name: "Favorites", description: "" });
    await ada.caller.lists.addItem({ listId: list.id, mediaId });
    await ada.caller.follows.follow({ username: "grace" });
    await grace.caller.library.save({ mediaId, status: "want" });
    await grace.caller.reviews.save({ target: { mediaId }, rating: 32, body: "Grace's words" });
    const dune = { type: "movie" as const, providerId: "438631", title: "Dune", releaseYear: 2021 };
    await ada.caller.recommendations.hide({ ...dune, posterUrl: null, backdropUrl: null });
    await grace.caller.recommendations.hide({
      type: "movie",
      providerId: "27205",
      title: "Inception",
      releaseYear: 2010,
      posterUrl: null,
      backdropUrl: null,
    });

    const exported = await ada.caller.profiles.export();

    expect(exported).toMatchObject({
      profile: { username: "ada", firstName: "Ada", email: "ada@example.com" },
      library: [
        { title: "The Matrix", type: "movie", providerId: "603", status: "finished", rating: 8.5 },
      ],
      reviews: [{ title: "The Matrix", body: "Still holds up.", season: null, episode: null }],
      lists: [{ name: "Favorites", titles: [{ title: "The Matrix" }] }],
      following: ["grace"],
      followers: [],
      hiddenSuggestions: [{ type: "movie", providerId: "438631", title: "Dune", year: 2021 }],
    });
    expect(JSON.stringify(exported)).not.toContain("Grace's words");
    expect(JSON.stringify(exported)).not.toContain("Inception");
    await expect(anonymous.profiles.export()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });
});
