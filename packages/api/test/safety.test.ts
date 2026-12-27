import { db } from "@yousiverse/db";
import {
  clubInvites,
  clubs,
  follows,
  importItems,
  imports,
  lists,
  media,
  profiles,
  reports,
  reviews,
  users,
} from "@yousiverse/db/schema";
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

async function befriend(a: Person, b: Person) {
  await a.caller.follows.follow({ username: b.user.name.toLowerCase() });
  await b.caller.follows.follow({ username: a.user.name.toLowerCase() });
}

describe("blocking", () => {
  it("deletes the club invitations between the two", async () => {
    await befriend(ada, grace);
    const club = await ada.caller.clubs.create({
      name: "Film night",
      description: "",
      mediaTypes: ["movie"],
      access: "invite_only",
    });
    await ada.caller.clubs.invite({ id: club.id, username: "grace" });
    expect(await db.$count(clubInvites)).toBe(1);

    await grace.caller.safety.block({ username: "ada" });

    expect(await db.$count(clubInvites)).toBe(0);
  });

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

    expect(await linus.caller.profiles.get({ username: "grace" })).toMatchObject({
      username: "grace",
    });
    expect((await linus.caller.reviews.list({ target: { mediaId } })).others).toHaveLength(2);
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
    await expect(asOwner.safety.failOnPurpose()).rejects.toMatchObject({
      code: "INTERNAL_SERVER_ERROR",
    });
  });

  it("shows reports to the owner and to reviewers the owner chose, and to nobody else", async () => {
    const { caller: asOwner } = await owner();
    await ada.caller.safety.report({ subject: "person", username: "grace", reason: "Rude." });

    await expect(linus.caller.safety.reports({ view: "open" })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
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
    expect(await linus.caller.safety.reports({ view: "open" })).toMatchObject([
      {
        subject: "person",
        about: { username: "grace" },
        reports: [{ by: "ada", reason: "Rude." }],
        resolvedAt: null,
      },
    ]);
    await expect(linus.caller.safety.reviewers()).rejects.toMatchObject({ code: "FORBIDDEN" });

    await asOwner.safety.setRole({ username: "linus", role: "member" });
    await expect(linus.caller.safety.reports({ view: "open" })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("closes a report, removing the review when asked, and keeps the review's words", async () => {
    const { caller: asOwner } = await owner();
    await grace.caller.reviews.save({ target: { mediaId }, rating: 32, body: "Spoilers ahead" });
    const [review] = await db.select({ id: reviews.id }).from(reviews);
    const reviewId = review?.id ?? "";
    await ada.caller.safety.report({ subject: "review", reviewId, reason: "Spoils it" });
    await linus.caller.safety.report({ subject: "review", reviewId, reason: "Spoils it too" });
    expect(await asOwner.safety.openReports()).toBe(2);

    const open = await asOwner.safety.reports({ view: "open" });
    expect(open).toMatchObject([
      {
        subject: "review",
        about: { username: "grace" },
        quoted: "Spoilers ahead",
        where: { title: { title: "The Matrix", providerId: "603" } },
        reports: [
          { by: "linus", reason: "Spoils it too" },
          { by: "ada", reason: "Spoils it" },
        ],
      },
    ]);
    await asOwner.safety.resolve({ id: open[0]?.id ?? "", outcome: "removed" });

    expect(await db.$count(reviews)).toBe(0);
    expect(await asOwner.safety.openReports()).toBe(0);
    expect(await asOwner.safety.reports({ view: "resolved" })).toMatchObject([
      { quoted: "Spoilers ahead", gone: true, outcome: "removed", resolvedBy: "reviewer" },
    ]);
  });

  it("shows words changed since the report, and what was decided about the person before", async () => {
    const { caller: asOwner } = await owner();
    await grace.caller.reviews.save({ target: { mediaId }, rating: 32, body: "Unkind words" });
    const [review] = await db.select({ id: reviews.id }).from(reviews);
    await ada.caller.safety.report({ subject: "person", username: "grace", reason: "Rude." });
    const [person] = await asOwner.safety.reports({ view: "open" });
    await asOwner.safety.resolve({ id: person?.id ?? "", outcome: "kept" });

    const report = { subject: "review", reviewId: review?.id ?? "", reason: "Unkind" } as const;
    await ada.caller.safety.report(report);
    await ada.caller.safety.report(report);
    await grace.caller.reviews.save({ target: { mediaId }, body: "Kind words" });

    expect(await db.$count(reports)).toBe(2);
    expect(await asOwner.safety.reports({ view: "open" })).toMatchObject([
      {
        quoted: "Unkind words",
        changed: true,
        gone: false,
        earlier: { total: 1, latest: [{ subject: "person", outcome: "kept" }] },
      },
    ]);
  });

  it("refuses a report of a review the reporter may not read", async () => {
    await grace.caller.reviews.save({
      target: { mediaId },
      rating: 32,
      body: "Only mine",
      visibility: "private",
    });
    const [review] = await db.select({ id: reviews.id }).from(reviews);

    await expect(
      ada.caller.safety.report({ subject: "review", reviewId: review?.id ?? "", reason: "x" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("takes reports of clubs, discussions, posts, lists, and notes, and removes each", async () => {
    const { caller: asOwner } = await owner();
    const club = await grace.caller.clubs.create({
      name: "Film night",
      description: "Rude words",
      mediaTypes: ["movie"],
      access: "public",
    });
    const discussion = { clubId: club.id, title: "Rude title", body: "Rude body" };
    const thread = await grace.caller.discussions.start(discussion);
    const post = await grace.caller.discussions.reply({ threadId: thread.id, body: "Rude post" });
    const list = await grace.caller.lists.create({ name: "Rude list", description: "" });
    await befriend(ada, grace);
    await grace.caller.recommend.send({ mediaId, usernames: ["ada"], note: "Rude note" });
    const [sent] = await ada.caller.recommend.received();

    const reason = "Rude";
    const all = [
      { subject: "note", recommendationId: sent?.id ?? "", reason },
      { subject: "list", listId: list.id, reason },
      { subject: "post", postId: post.id, reason },
      { subject: "discussion", threadId: thread.id, reason },
      { subject: "club", clubId: club.id, reason },
    ] as const;
    await expect(linus.caller.safety.report(all[0])).rejects.toMatchObject({ code: "NOT_FOUND" });
    for (const report of all) {
      await expect(grace.caller.safety.report(report)).rejects.toMatchObject({ code: "NOT_FOUND" });
      await ada.caller.safety.report(report);
    }

    const open = await asOwner.safety.reports({ view: "open" });
    expect(open.map(({ subject, quoted }) => [subject, quoted])).toEqual([
      ["club", "Film night\n\nRude words"],
      ["discussion", "Rude title\n\nRude body"],
      ["post", "Rude post"],
      ["list", "Rude list"],
      ["note", "Rude note"],
    ]);
    expect(open.every(({ gone, changed }) => !gone && !changed)).toBe(true);
    for (const { id } of open) {
      await asOwner.safety.resolve({ id, outcome: "removed" });
    }

    expect(await db.$count(lists)).toBe(0);
    expect(await db.$count(clubs)).toBe(0);
    expect(await ada.caller.recommend.received()).toMatchObject([{ note: null }]);
  });

  it("hides reports of an invite-only club from those outside it", async () => {
    const club = await grace.caller.clubs.create({
      name: "Secret",
      description: "",
      mediaTypes: ["movie"],
      access: "invite_only",
    });
    const discussion = { clubId: club.id, title: "Title", body: "Body" };
    const thread = await grace.caller.discussions.start(discussion);
    for (const report of [
      { subject: "club", clubId: club.id, reason: "x" },
      { subject: "discussion", threadId: thread.id, reason: "x" },
    ] as const) {
      await expect(ada.caller.safety.report(report)).rejects.toMatchObject({ code: "NOT_FOUND" });
    }
  });

  it("keeps a report when the person it is about deletes their account", async () => {
    const { caller: asOwner } = await owner();
    await ada.caller.safety.report({ subject: "person", username: "grace", reason: "Rude." });

    await grace.caller.profiles.deleteAccount();

    expect(await asOwner.safety.reports({ view: "open" })).toMatchObject([
      { about: null, gone: true, canSuspend: false, reports: [{ reason: "Rude." }] },
    ]);
    expect(await db.$count(profiles, eq(profiles.username, "grace"))).toBe(0);
  });
});

describe("suspending", () => {
  const owner = () => signedInAs("Reviewer");

  it("hides everything a person made, and keeps them out of all but their own data", async () => {
    const { caller: asOwner } = await owner();
    await befriend(ada, grace);
    await grace.caller.library.save({ mediaId, status: "finished", rating: 30 });
    await grace.caller.reviews.save({ target: { mediaId }, body: "Grace's words" });
    const list = await grace.caller.lists.create({ name: "Grace's list", description: "" });
    const club = await ada.caller.clubs.create({
      name: "Film night",
      description: "",
      mediaTypes: ["movie"],
      access: "public",
    });
    await grace.caller.clubs.join({ id: club.id });
    const thread = await ada.caller.discussions.start({
      clubId: club.id,
      title: "Ada's",
      body: "Hello",
    });
    await grace.caller.discussions.reply({ threadId: thread.id, body: "Grace's post" });
    const hers = { clubId: club.id, title: "Grace's", body: "Hello" };
    const hidden = await grace.caller.discussions.start(hers);
    await linus.caller.safety.report({ subject: "person", username: "grace", reason: "Rude." });

    const [report] = await asOwner.safety.reports({ view: "open" });
    expect(report?.canSuspend).toBe(true);
    await asOwner.safety.resolve({ id: report?.id ?? "", outcome: "suspended" });

    const refused = { code: "NOT_FOUND" };
    await expect(ada.caller.profiles.get({ username: "grace" })).rejects.toMatchObject(refused);
    await expect(ada.caller.lists.get({ id: list.id })).rejects.toMatchObject(refused);
    await expect(ada.caller.discussions.get({ id: hidden.id })).rejects.toMatchObject(refused);
    expect((await ada.caller.reviews.list({ target: { mediaId } })).others).toEqual([]);
    expect(await ada.caller.ratings.summary({ target: { mediaId } })).toMatchObject({ count: 0 });
    expect(await ada.caller.discussions.list({ clubId: club.id })).toMatchObject([
      { title: "Ada's", replyCount: 0 },
    ]);
    expect((await ada.caller.discussions.get({ id: thread.id })).replies).toEqual([]);
    expect(await ada.caller.clubs.get({ id: club.id })).toMatchObject({ memberCount: 1 });
    expect(await ada.caller.follows.mine()).toEqual([]);

    await expect(grace.caller.home.shell()).rejects.toMatchObject({
      code: "FORBIDDEN",
      message: expect.stringContaining("suspended"),
    });
    expect(await grace.caller.profiles.export()).toMatchObject({ library: [{ rating: 7.5 }] });

    expect(await asOwner.safety.suspended()).toMatchObject([{ username: "grace" }]);
    await asOwner.safety.lift({ username: "grace" });
    expect(await ada.caller.profiles.get({ username: "grace" })).toMatchObject({
      username: "grace",
    });
    expect(await grace.caller.home.shell()).toMatchObject({ username: "grace" });

    await asOwner.safety.suspend({ username: "grace" });
    await grace.caller.profiles.deleteAccount();
    expect(await db.$count(users, eq(users.id, grace.user.id))).toBe(0);
  });

  it("never touches the owner, and leaves reviewers to the owner", async () => {
    const { caller: asOwner } = await owner();
    for (const username of ["ada", "grace"]) {
      await asOwner.safety.setRole({ username, role: "reviewer" });
    }

    await expect(linus.caller.safety.suspend({ username: "ada" })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(ada.caller.safety.suspend({ username: "reviewer" })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    await expect(ada.caller.safety.suspend({ username: "grace" })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await ada.caller.safety.suspend({ username: "linus" });
    await asOwner.safety.suspend({ username: "grace" });
    expect(await asOwner.safety.suspended()).toHaveLength(2);

    await asOwner.safety.report({ subject: "person", username: "ada", reason: "Rude." });
    const [about] = await ada.caller.safety.reports({ view: "open" });
    expect(about).toMatchObject({ canSettle: false, canSuspend: false });
    await expect(
      ada.caller.safety.resolve({ id: about?.id ?? "", outcome: "kept" }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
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

  it("includes what they wrote and chose in clubs, their imports, blocks, and reports", async () => {
    const club = await ada.caller.clubs.create({
      name: "Film night",
      description: "",
      mediaTypes: ["movie"],
      access: "public",
    });
    await ada.caller.clubs.addPick({ id: club.id, mediaId });
    const discussion = { clubId: club.id, title: "First up", body: "Thoughts?" };
    const thread = await ada.caller.discussions.start(discussion);
    await ada.caller.discussions.reply({ threadId: thread.id, body: "Mine first" });
    await grace.caller.clubs.join({ id: club.id });
    await grace.caller.discussions.reply({ threadId: thread.id, body: "Grace's post" });
    await ada.caller.safety.report({ subject: "person", username: "linus", reason: "Spam" });
    await ada.caller.safety.block({ username: "linus" });
    const [made] = await db
      .insert(imports)
      .values({ userId: ada.user.id, source: "imdb", visibility: "public" })
      .returning({ id: imports.id });
    await db
      .insert(importItems)
      .values({ importId: made?.id ?? "", position: 0, type: "movie", title: "Heat", rating: 36 });

    const exported = await ada.caller.profiles.export();

    expect(exported).toMatchObject({
      clubs: [{ name: "Film night", role: "admin" }],
      clubPicks: [{ club: "Film night", title: "The Matrix" }],
      discussions: [{ club: "Film night", title: "First up", body: "Thoughts?" }],
      discussionPosts: [{ club: "Film night", discussion: "First up", body: "Mine first" }],
      imports: [{ source: "imdb", titles: [{ title: "Heat", rating: 9 }] }],
      subscriptions: [],
      blocked: ["linus"],
      reports: [{ about: "person", reason: "Spam" }],
      suggestedLinks: [],
    });
    expect(JSON.stringify(exported)).not.toContain("Grace's post");
  });
});
