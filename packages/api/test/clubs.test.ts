import { db } from "@yousiverse/db";
import { clubMembers, clubs, users } from "@yousiverse/db/schema";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { anonymous, signedIn, signedInAs } from "./helpers";

type Caller = Awaited<ReturnType<typeof signedInAs>>["caller"];

type NewClub = Parameters<Caller["clubs"]["create"]>[0];

const BOOK_CLUB: NewClub = { name: "Slow Readers", access: "public", mediaTypes: ["book"] };
const FILM_CLUB: NewClub = {
  name: "Friday Films",
  description: "One film a week.",
  access: "invite_only",
  mediaTypes: ["tv", "movie"],
};

async function inviteCodeOf(owner: Caller, id: string) {
  const { inviteCode } = await owner.clubs.get({ id });
  if (!inviteCode) throw new Error("The owner was not given an invite code.");
  return inviteCode;
}

describe("clubs", () => {
  beforeEach(async () => {
    await db.delete(users);
  });

  it("requires signing in, and a username, to start a club", async () => {
    const quiet = await signedInAs("Quiet", { username: false });

    await expect(anonymous.clubs.create(BOOK_CLUB)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(quiet.caller.clubs.create(BOOK_CLUB)).rejects.toMatchObject({
      code: "PRECONDITION_FAILED",
    });
    expect(await db.select().from(clubs)).toHaveLength(0);
  });

  it("makes the creator the owner and first member, with media types in a fixed order", async () => {
    const ada = await signedInAs("Ada");

    const { id } = await ada.caller.clubs.create(FILM_CLUB);

    expect(await ada.caller.clubs.get({ id })).toMatchObject({
      name: "Friday Films",
      description: "One film a week.",
      access: "invite_only",
      mediaTypes: ["movie", "tv"],
      owner: "ada",
      memberCount: 1,
      members: [{ username: "ada", name: "Ada" }],
      isMember: true,
      isOwner: true,
      canJoin: false,
      inviteCode: expect.stringMatching(/^[\w-]{20,}$/),
    });
    expect(await ada.caller.clubs.mine()).toMatchObject([{ id, memberCount: 1 }]);
  });

  it("refuses a club that covers no media types", async () => {
    const ada = await signedInAs("Ada");

    await expect(ada.caller.clubs.create({ ...BOOK_CLUB, mediaTypes: [] })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
  });

  it("lets anyone see and join a public club, and lists it for discovery", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    const { id } = await ada.caller.clubs.create(BOOK_CLUB);

    expect(await signedIn.clubs.get({ id })).toMatchObject({
      name: "Slow Readers",
      isMember: false,
      canJoin: true,
      inviteCode: null,
      members: [{ username: "ada" }],
    });
    expect(await signedIn.clubs.discover()).toMatchObject([{ id, memberCount: 1 }]);

    await grace.caller.clubs.join({ id });
    await grace.caller.clubs.join({ id });

    expect(await grace.caller.clubs.get({ id })).toMatchObject({
      memberCount: 2,
      isMember: true,
      isOwner: false,
      canJoin: false,
      inviteCode: null,
    });
    expect(await grace.caller.clubs.mine()).toMatchObject([{ id }]);
  });

  it("finds public clubs by name, and an invite-only club only for its members", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    const open = await ada.caller.clubs.create({ ...BOOK_CLUB, name: "Slow Readers" });
    const closed = await ada.caller.clubs.create({
      ...BOOK_CLUB,
      name: "Secret readers",
      access: "invite_only",
    });

    expect(await grace.caller.clubs.search({ query: "readers" })).toEqual([
      { id: open.id, name: "Slow Readers", memberCount: 1 },
    ]);
    expect(await ada.caller.clubs.search({ query: "readers" })).toEqual([
      { id: closed.id, name: "Secret readers", memberCount: 1 },
      { id: open.id, name: "Slow Readers", memberCount: 1 },
    ]);
  });

  it("closes every way back in when a member is removed", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    const { id } = await ada.caller.clubs.create(FILM_CLUB);
    const { inviteCode } = await ada.caller.clubs.get({ id });
    if (!inviteCode) throw new Error("The club has no invite code.");
    await grace.caller.clubs.join({ id, invite: inviteCode });

    await ada.caller.clubs.removeMember({ id, username: "grace" });

    expect((await ada.caller.clubs.get({ id })).inviteCode).not.toBe(inviteCode);
    await expect(grace.caller.clubs.join({ id, invite: inviteCode })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("says who runs each listed club and who its first four members are, the owner first", async () => {
    const ada = await signedInAs("Ada");
    const { id } = await ada.caller.clubs.create(BOOK_CLUB);
    for (const name of ["Grace", "Linus", "Marie", "Alan"]) {
      const { caller } = await signedInAs(name);
      await caller.clubs.join({ id });
    }

    const expected = [
      {
        id,
        owner: "ada",
        memberCount: 5,
        members: ["Ada", "Grace", "Linus", "Marie"].map((name) => ({
          username: name.toLowerCase(),
          name,
        })),
        hue: null,
        picks: [],
        latestDiscussion: null,
      },
    ];
    expect(await signedIn.clubs.discover()).toMatchObject(expected);
    expect(await ada.caller.clubs.mine()).toMatchObject(expected);
  });

  it("says who in a club the viewer follows, who follows them, and which member they are", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    const linus = await signedInAs("Linus");
    const { id } = await ada.caller.clubs.create(BOOK_CLUB);
    await grace.caller.clubs.join({ id });
    await linus.caller.clubs.join({ id });
    await grace.caller.follows.follow({ username: "ada" });
    await linus.caller.follows.follow({ username: "grace" });

    const nobody = { isFollowing: false, followsYou: false, isViewer: false };
    expect((await grace.caller.clubs.get({ id })).members).toEqual([
      { username: "ada", name: "Ada", picture: null, ...nobody, isFollowing: true },
      { username: "grace", name: "Grace", picture: null, ...nobody, isViewer: true },
      { username: "linus", name: "Linus", picture: null, ...nobody, followsYou: true },
    ]);
    expect((await signedIn.clubs.get({ id })).members).toEqual([
      { username: "ada", name: "Ada", picture: null, ...nobody },
      { username: "grace", name: "Grace", picture: null, ...nobody },
      { username: "linus", name: "Linus", picture: null, ...nobody },
    ]);
  });

  it("lists public clubs largest first, and newest first among clubs of the same size", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    const first = await ada.caller.clubs.create({ ...BOOK_CLUB, name: "First" });
    const second = await ada.caller.clubs.create({ ...BOOK_CLUB, name: "Second" });
    const third = await ada.caller.clubs.create({ ...BOOK_CLUB, name: "Third" });
    await db
      .update(clubs)
      .set({ createdAt: new Date("2020-01-01T00:00:00Z") })
      .where(eq(clubs.id, first.id));
    await db
      .update(clubs)
      .set({ createdAt: new Date("2021-01-01T00:00:00Z") })
      .where(eq(clubs.id, second.id));
    await grace.caller.clubs.join({ id: first.id });

    const listed = await signedIn.clubs.discover();

    expect(listed.map((club) => club.name)).toEqual(["First", "Third", "Second"]);
    expect(listed.map((club) => club.id)).toContain(third.id);
  });

  it("hides an invite-only club from everyone without its invite code", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    const { id } = await ada.caller.clubs.create(FILM_CLUB);

    for (const caller of [signedIn, grace.caller]) {
      await expect(caller.clubs.get({ id })).rejects.toMatchObject({ code: "NOT_FOUND" });
      await expect(caller.clubs.get({ id, invite: "wrong" })).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
    }
    await expect(grace.caller.clubs.join({ id })).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(grace.caller.clubs.join({ id, invite: "wrong" })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    expect(await signedIn.clubs.discover()).toEqual([]);
    expect(await db.select().from(clubMembers)).toHaveLength(1);
  });

  it("shows an invited person the club but not its members, and lets them join", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    const { id } = await ada.caller.clubs.create(FILM_CLUB);
    const invite = await inviteCodeOf(ada.caller, id);

    expect(await grace.caller.clubs.get({ id, invite })).toMatchObject({
      name: "Friday Films",
      memberCount: 1,
      members: [],
      isMember: false,
      canJoin: true,
      inviteCode: null,
    });

    await grace.caller.clubs.join({ id, invite });

    expect(await grace.caller.clubs.get({ id })).toMatchObject({
      isMember: true,
      members: [{ username: "ada" }, { username: "grace" }],
      inviteCode: null,
    });
  });

  it("stops an old invite link working once the owner resets it", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    const { id } = await ada.caller.clubs.create(FILM_CLUB);
    const oldInvite = await inviteCodeOf(ada.caller, id);

    await expect(grace.caller.clubs.resetInvite({ id })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    const { inviteCode } = await ada.caller.clubs.resetInvite({ id });

    expect(inviteCode).not.toBe(oldInvite);
    await expect(grace.caller.clubs.join({ id, invite: oldInvite })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await grace.caller.clubs.join({ id, invite: inviteCode });
    expect(await grace.caller.clubs.get({ id })).toMatchObject({ isMember: true });
  });

  it("requires a username to join", async () => {
    const ada = await signedInAs("Ada");
    const quiet = await signedInAs("Quiet", { username: false });
    const { id } = await ada.caller.clubs.create(BOOK_CLUB);

    await expect(quiet.caller.clubs.join({ id })).rejects.toMatchObject({
      code: "PRECONDITION_FAILED",
    });
  });

  it("lets a member leave, but not the owner", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    const { id } = await ada.caller.clubs.create(FILM_CLUB);
    await grace.caller.clubs.join({ id, invite: await inviteCodeOf(ada.caller, id) });

    await expect(ada.caller.clubs.leave({ id })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await grace.caller.clubs.leave({ id });

    expect(await ada.caller.clubs.get({ id })).toMatchObject({ memberCount: 1 });
    // Having left an invite-only club, she can no longer see it.
    await expect(grace.caller.clubs.get({ id })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("lets only the owner change the club, remove a member, or delete it", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    const linus = await signedInAs("Linus");
    const { id } = await ada.caller.clubs.create(BOOK_CLUB);
    await grace.caller.clubs.join({ id });
    await linus.caller.clubs.join({ id });

    await expect(
      grace.caller.clubs.update({ id, ...BOOK_CLUB, name: "Taken over" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(grace.caller.clubs.removeMember({ id, username: "linus" })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await grace.caller.clubs.remove({ id });
    expect(await signedIn.clubs.get({ id })).toMatchObject({
      name: "Slow Readers",
      memberCount: 3,
    });

    await ada.caller.clubs.update({
      id,
      name: "Slower Readers",
      access: "public",
      mediaTypes: ["book", "movie"],
    });
    await ada.caller.clubs.removeMember({ id, username: "linus" });
    await expect(ada.caller.clubs.removeMember({ id, username: "ada" })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    expect(await signedIn.clubs.get({ id })).toMatchObject({
      name: "Slower Readers",
      description: null,
      mediaTypes: ["movie", "book"],
      members: [{ username: "ada" }, { username: "grace" }],
    });

    await ada.caller.clubs.remove({ id });
    await expect(signedIn.clubs.get({ id })).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(await db.select().from(clubMembers)).toHaveLength(0);
  });

  it("never returns an email address", async () => {
    const ada = await signedInAs("Ada");
    const { id } = await ada.caller.clubs.create(BOOK_CLUB);

    expect(JSON.stringify(await signedIn.clubs.get({ id }))).not.toContain("example.com");
  });
});
