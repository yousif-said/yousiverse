import { db } from "@yousiverse/db";
import {
  clubMembers,
  clubs,
  follows,
  libraryEntries,
  media,
  profiles,
  ratings,
  users,
} from "@yousiverse/db/schema";
import { beforeEach, describe, expect, it } from "vitest";
import { anonymous, signedIn, signedInAs } from "./helpers";

describe("profiles", () => {
  beforeEach(async () => {
    await db.delete(users);
  });

  it("requires signing in", async () => {
    await expect(anonymous.profiles.me()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(
      anonymous.profiles.save({ username: "ada", firstName: "Ada" }),
    ).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
  });

  it("has no username until one is chosen", async () => {
    const { caller } = await signedInAs("Ada", { username: false });

    expect(await caller.profiles.me()).toEqual({
      name: "Ada",
      username: null,
      firstName: "",
      lastName: null,
      defaultVisibility: null,
      picture: null,
      pictureKind: "initials",
      pictureDrawing: null,
      pictureMediaId: null,
      canUploadPicture: true,
    });
    expect(await caller.home.shell()).toMatchObject({ needsSetup: true });
  });

  it("chooses a username and a name, lowering capitals and trimming spaces", async () => {
    const { caller } = await signedInAs("Ada", { username: false });

    await caller.profiles.save({
      username: "  Ada_L ",
      firstName: " Ada ",
      lastName: " Lovelace ",
    });

    expect(await caller.profiles.me()).toEqual({
      name: "Ada Lovelace",
      username: "ada_l",
      firstName: "Ada",
      lastName: "Lovelace",
      defaultVisibility: null,
      picture: null,
      pictureKind: "initials",
      pictureDrawing: null,
      pictureMediaId: null,
      canUploadPicture: true,
    });
    expect(await caller.home.shell()).toMatchObject({ needsSetup: false });
  });

  it("needs a first name and takes a last name or none", async () => {
    const { caller } = await signedInAs("Ada", { username: false });

    await caller.profiles.save({ username: "ada", firstName: "Ada", lastName: "  " });

    expect(await caller.profiles.me()).toMatchObject({ name: "Ada", lastName: null });
  });

  it("changes a username and lets the person keep their own", async () => {
    const { caller } = await signedInAs("Ada");

    await caller.profiles.save({ username: "ada", firstName: "Ada", lastName: "L." });
    await caller.profiles.save({ username: "countess", firstName: "Ada", lastName: "L." });

    expect(await caller.profiles.me()).toMatchObject({ name: "Ada L.", username: "countess" });
  });

  it("refuses a username someone else has, whatever its capitals", async () => {
    await signedInAs("Ada");
    const grace = await signedInAs("Grace");

    await expect(
      grace.caller.profiles.save({ username: "ADA", firstName: "Grace" }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    expect(await grace.caller.profiles.me()).toMatchObject({ username: "grace" });
  });

  it.each(["ab", "a".repeat(21), "ada lovelace", "ada-l", "ada.l", "ädä"])(
    "rejects the username %j",
    async (username) => {
      const { caller } = await signedInAs("Ada", { username: false });

      await expect(caller.profiles.save({ username, firstName: "Ada" })).rejects.toMatchObject({
        code: "BAD_REQUEST",
      });
    },
  );

  it("rejects an empty first name", async () => {
    const { caller } = await signedInAs("Ada");

    await expect(caller.profiles.save({ username: "ada", firstName: "  " })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
  });
});

describe("profiles.fold", () => {
  beforeEach(async () => {
    await db.delete(users);
  });

  it("keeps the sections a person folded, once each, until they unfold them", async () => {
    const ada = await signedInAs("Ada");
    const fold = (section: string, folded: boolean) =>
      ada.caller.profiles.fold({ section, folded });
    const kept = async () => (await ada.caller.home.shell()).collapsed;

    await fold("because:one", true);
    await fold("because:two", true);
    await fold("because:one", true);
    expect(await kept()).toEqual(["because:two", "because:one"]);

    await fold("because:two", false);
    expect(await kept()).toEqual(["because:one"]);
  });

  it("forgets the oldest once there are a hundred", async () => {
    const ada = await signedInAs("Ada");
    await db
      .update(profiles)
      .set({ collapsed: Array.from({ length: 100 }, (_, index) => `row:${index}`) });

    await ada.caller.profiles.fold({ section: "row:new", folded: true });

    const { collapsed } = await ada.caller.home.shell();
    expect(collapsed).toHaveLength(100);
    expect(collapsed[0]).toBe("row:1");
    expect(collapsed.at(-1)).toBe("row:new");
  });
});

describe("profiles.deleteAccount", () => {
  beforeEach(async () => {
    await db.delete(users);
    await db.delete(media);
  });

  it("requires signing in", async () => {
    await expect(anonymous.profiles.deleteAccount()).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
  });

  it("deletes the person and everything of theirs, and nobody else's", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    const [title] = await db
      .insert(media)
      .values({ type: "movie", title: "The Matrix", provider: "tmdb", providerId: "603" })
      .returning({ id: media.id });
    const mediaId = title?.id ?? "";
    for (const person of [ada, grace]) {
      await person.caller.library.save({ mediaId, status: "finished", rating: 30 });
      await person.caller.ratings.save({ target: { mediaId }, value: 32 });
    }
    await ada.caller.follows.follow({ username: "grace" });
    await grace.caller.follows.follow({ username: "ada" });

    await ada.caller.profiles.deleteAccount();

    expect(await db.select({ id: users.id }).from(users)).toEqual([{ id: grace.user.id }]);
    expect(await db.select({ userId: libraryEntries.userId }).from(libraryEntries)).toEqual([
      { userId: grace.user.id },
    ]);
    expect(await db.select({ userId: ratings.userId }).from(ratings)).toEqual([
      { userId: grace.user.id },
    ]);
    expect(await db.$count(follows)).toBe(0);
    await expect(signedIn.profiles.get({ username: "ada" })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("passes a club to its longest-standing other member, and drops one that has nobody else", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    const linus = await signedInAs("Linus");
    const club = { description: "", access: "public" as const, mediaTypes: ["book" as const] };
    const shared = await ada.caller.clubs.create({ ...club, name: "Shared" });
    await ada.caller.clubs.create({ ...club, name: "Alone" });
    await grace.caller.clubs.join({ id: shared.id });
    await linus.caller.clubs.join({ id: shared.id });

    await ada.caller.profiles.deleteAccount();

    expect(await db.select({ name: clubs.name, ownerId: clubs.ownerId }).from(clubs)).toEqual([
      { name: "Shared", ownerId: grace.user.id },
    ]);
    expect(await db.$count(clubMembers)).toBe(2);
  });
});
