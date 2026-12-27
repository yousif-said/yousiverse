import { db } from "@yousiverse/db";
import { follows, media, users } from "@yousiverse/db/schema";
import { and, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { anonymous, signedIn, signedInAs } from "./helpers";

describe("follows", () => {
  beforeEach(async () => {
    await db.delete(users);
  });

  it("requires signing in to follow or unfollow", async () => {
    await signedInAs("Ada");

    await expect(anonymous.follows.follow({ username: "ada" })).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    await expect(anonymous.follows.unfollow({ username: "ada" })).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
  });

  it("follows a person once, however many times it is asked", async () => {
    const ada = await signedInAs("Ada");
    await signedInAs("Grace");

    await ada.caller.follows.follow({ username: "grace" });
    await ada.caller.follows.follow({ username: "GRACE" });

    expect(await db.select().from(follows)).toHaveLength(1);
    expect(await ada.caller.profiles.get({ username: "grace" })).toMatchObject({
      followerCount: 1,
      followingCount: 0,
      isFollowing: true,
      followsYou: false,
    });
    expect(await signedIn.profiles.get({ username: "ada" })).toMatchObject({
      followerCount: 0,
      followingCount: 1,
      isFollowing: false,
      followsYou: false,
    });
  });

  it("tells a person who follows them back", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    await ada.caller.follows.follow({ username: "grace" });

    expect(await grace.caller.profiles.get({ username: "ada" })).toMatchObject({
      isFollowing: false,
      followsYou: true,
    });
  });

  it("unfollows, leaving other people's follows alone", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    await signedInAs("Linus");
    await ada.caller.follows.follow({ username: "linus" });
    await grace.caller.follows.follow({ username: "linus" });

    await ada.caller.follows.unfollow({ username: "linus" });
    await ada.caller.follows.unfollow({ username: "linus" });

    expect(await signedIn.follows.followers({ username: "linus" })).toEqual({
      people: [{ username: "grace", name: "Grace", picture: null }],
      unnamed: 0,
    });
  });

  it("refuses following yourself or a username nobody has", async () => {
    const ada = await signedInAs("Ada");

    await expect(ada.caller.follows.follow({ username: "ada" })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    await expect(ada.caller.follows.follow({ username: "nobody" })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(signedIn.follows.followers({ username: "nobody" })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("lists followers and following by username, counting people who have none", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    const quiet = await signedInAs("Quiet", { username: false });
    await signedInAs("Linus");
    await grace.caller.follows.follow({ username: "ada" });
    await quiet.caller.follows.follow({ username: "ada" });
    await ada.caller.follows.follow({ username: "linus" });

    expect(await signedIn.follows.followers({ username: "ada" })).toEqual({
      people: [{ username: "grace", name: "Grace", picture: null }],
      unnamed: 1,
    });
    expect(await signedIn.follows.following({ username: "ada" })).toEqual({
      people: [{ username: "linus", name: "Linus", picture: null }],
      unnamed: 0,
    });
    expect(JSON.stringify(await signedIn.follows.followers({ username: "ada" }))).not.toContain(
      "example.com",
    );
  });

  it("lists who the signed-in person follows, newest first, saying who follows back", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    await signedInAs("Linus");
    await ada.caller.follows.follow({ username: "grace" });
    await ada.caller.follows.follow({ username: "linus" });
    await grace.caller.follows.follow({ username: "ada" });
    await db
      .update(follows)
      .set({ createdAt: new Date("2020-01-01T00:00:00Z") })
      .where(and(eq(follows.followerId, ada.user.id), eq(follows.followedId, grace.user.id)));

    expect(await ada.caller.follows.mine()).toEqual([
      { username: "linus", name: "Linus", picture: null, followsYou: false },
      { username: "grace", name: "Grace", picture: null, followsYou: true },
    ]);
    expect(await ada.caller.follows.mine({ limit: 1 })).toMatchObject([{ username: "linus" }]);
    expect(await grace.caller.follows.mine()).toEqual([
      { username: "ada", name: "Ada", picture: null, followsYou: true },
    ]);
    await expect(anonymous.follows.mine()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("suggests followers first, then people followed by the people one follows", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    const linus = await signedInAs("Linus");
    const marie = await signedInAs("Marie");
    await signedInAs("Alan");
    await signedInAs("Barbara");
    await ada.caller.follows.follow({ username: "grace" });
    await ada.caller.follows.follow({ username: "linus" });
    await grace.caller.follows.follow({ username: "alan" });
    await linus.caller.follows.follow({ username: "alan" });
    await linus.caller.follows.follow({ username: "barbara" });
    await marie.caller.follows.follow({ username: "ada" });

    expect(await ada.caller.follows.suggestions()).toEqual([
      {
        username: "marie",
        name: "Marie",
        picture: null,
        followsYou: true,
        sharedCount: 0,
        ratingCount: 0,
      },
      {
        username: "alan",
        name: "Alan",
        picture: null,
        followsYou: false,
        sharedCount: 0,
        ratingCount: 0,
      },
      {
        username: "barbara",
        name: "Barbara",
        picture: null,
        followsYou: false,
        sharedCount: 0,
        ratingCount: 0,
      },
    ]);
  });

  it("counts only the ratings of titles a person shows to everyone", async () => {
    await db.delete(media);
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    const added = await db
      .insert(media)
      .values(
        ["603", "604", "605"].map((providerId) => ({
          type: "movie" as const,
          title: `Film ${providerId}`,
          provider: "tmdb" as const,
          providerId,
        })),
      )
      .returning({ id: media.id });
    const seenBy = ["public", "friends", "private"] as const;
    for (const [index, { id: mediaId }] of added.entries()) {
      const visibility = seenBy[index];
      await grace.caller.library.save({ mediaId, status: "finished", rating: 32, visibility });
    }

    expect(await ada.caller.follows.suggestions()).toMatchObject([
      { username: "grace", ratingCount: 1 },
    ]);
  });

  it("never suggests the viewer, people already followed, or the same person twice", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    const linus = await signedInAs("Linus");
    await signedInAs("Marie");
    await ada.caller.follows.follow({ username: "grace" });
    await grace.caller.follows.follow({ username: "ada" });
    await grace.caller.follows.follow({ username: "linus" });
    await linus.caller.follows.follow({ username: "ada" });

    expect(await ada.caller.follows.suggestions()).toEqual([
      {
        username: "linus",
        name: "Linus",
        picture: null,
        followsYou: true,
        sharedCount: 0,
        ratingCount: 0,
      },
    ]);

    await ada.caller.follows.follow({ username: "linus" });
    expect(await ada.caller.follows.suggestions()).toEqual([]);
  });

  it("suggests nobody to someone with no follows either way, and only people with a username", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    const quiet = await signedInAs("Quiet", { username: false });
    await quiet.caller.follows.follow({ username: "ada" });

    expect(await grace.caller.follows.suggestions()).toEqual([]);
    expect(await ada.caller.follows.suggestions()).toEqual([]);
    expect(JSON.stringify(await ada.caller.follows.suggestions())).not.toContain("example.com");
    await expect(anonymous.follows.suggestions()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("removes a person's follows when their account is deleted", async () => {
    const ada = await signedInAs("Ada");
    await signedInAs("Grace");
    await ada.caller.follows.follow({ username: "grace" });

    await db.delete(users);

    expect(await db.select().from(follows)).toHaveLength(0);
  });
});

describe("profiles.search", () => {
  beforeEach(async () => {
    await db.delete(users);
  });

  it("finds people by part of their username or display name, whatever the capitals", async () => {
    await signedInAs("Ada");
    await signedInAs("Adam");
    await signedInAs("Grace");
    await signedInAs("Hidden", { username: false });

    expect(await signedIn.profiles.search({ query: "AD" })).toEqual([
      { username: "ada", name: "Ada", picture: null },
      { username: "adam", name: "Adam", picture: null },
    ]);
    expect(await signedIn.profiles.search({ query: "race" })).toEqual([
      { username: "grace", name: "Grace", picture: null },
    ]);
    expect(await signedIn.profiles.search({ query: "hidden" })).toEqual([]);
  });

  it("treats % and _ as ordinary characters, not wildcards", async () => {
    await signedInAs("Ada");

    expect(await signedIn.profiles.search({ query: "%" })).toEqual([]);
    expect(await signedIn.profiles.search({ query: "a_a" })).toEqual([]);
  });

  it("never returns an email address", async () => {
    await signedInAs("Ada");

    expect(JSON.stringify(await signedIn.profiles.search({ query: "example" }))).toBe("[]");
    expect(JSON.stringify(await signedIn.profiles.search({ query: "ada" }))).not.toContain("@");
  });

  it("tells someone about a new follower once, until they have been shown it", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    const linus = await signedInAs("Linus");
    await ada.caller.follows.follow({ username: "grace" });
    await grace.caller.follows.follow({ username: "ada" });
    await linus.caller.follows.follow({ username: "ada" });

    expect(await ada.caller.home.shell()).toMatchObject({ newFollowers: 2 });
    expect(await ada.caller.follows.news()).toMatchObject([
      { username: "linus", name: "Linus", isNew: true, isFollowing: false },
      { username: "grace", name: "Grace", isNew: true, isFollowing: true },
    ]);
    expect(await grace.caller.follows.news()).toMatchObject([{ username: "ada" }]);

    await ada.caller.follows.markSeen();

    expect(await ada.caller.follows.news()).toMatchObject([
      { username: "linus", isNew: false },
      { username: "grace", isNew: false },
    ]);
    expect(await ada.caller.home.shell()).toMatchObject({ newFollowers: 0 });
    expect(await ada.caller.home.summary()).toMatchObject({ newFollowers: [] });
    expect(await grace.caller.follows.news()).toMatchObject([{ username: "ada", isNew: true }]);

    await linus.caller.follows.unfollow({ username: "ada" });
    await linus.caller.follows.follow({ username: "ada" });
    expect(await ada.caller.follows.news()).toMatchObject([
      { username: "linus", isNew: true },
      { username: "grace", isNew: false },
    ]);
    expect(await ada.caller.home.summary()).toMatchObject({
      newFollowers: [{ username: "linus" }],
    });
  });

  it("counts friends, following, and followers, and lists friends alone when asked", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    const linus = await signedInAs("Linus");
    await signedInAs("Marie");
    await ada.caller.follows.follow({ username: "grace" });
    await ada.caller.follows.follow({ username: "marie" });
    await grace.caller.follows.follow({ username: "ada" });
    await linus.caller.follows.follow({ username: "ada" });

    expect(await ada.caller.follows.counts()).toEqual({ friends: 1, following: 2, followers: 2 });
    expect(await ada.caller.follows.mine({ friends: true })).toMatchObject([{ username: "grace" }]);
  });

  it("returns as many followers as are asked for", async () => {
    const ada = await signedInAs("Ada");
    for (const name of ["Grace", "Linus", "Marie"]) {
      const follower = await signedInAs(name);
      await follower.caller.follows.follow({ username: "ada" });
    }

    const { people } = await signedIn.follows.followers({ username: "ada", limit: 2 });

    expect(people.map((person) => person.username)).toEqual(["marie", "linus"]);
    expect((await ada.caller.follows.followers({ username: "ada" })).people).toHaveLength(3);
  });
});
