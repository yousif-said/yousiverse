import { db } from "@yousiverse/db";
import { clubInvites, media, users } from "@yousiverse/db/schema";
import * as tmdb from "@yousiverse/integrations/tmdb";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { signedInAs } from "./helpers";

type Person = Awaited<ReturnType<typeof signedInAs>>;

const MATRIX = "603";

async function befriend(a: Person, b: Person) {
  await a.caller.follows.follow({ username: b.user.name.toLowerCase() });
  await b.caller.follows.follow({ username: a.user.name.toLowerCase() });
}

async function addTitles() {
  const [hades, dune] = await db
    .insert(media)
    .values([
      { type: "game", title: "Hades", provider: "igdb", providerId: "113112" },
      { type: "book", title: "Dune", provider: "open_library", providerId: "OL893414W" },
    ])
    .returning({ id: media.id });
  if (!hades || !dune) throw new Error("Titles were not created.");
  return { hades: hades.id, dune: dune.id };
}

let ada: Person;
let grace: Person;
let linus: Person;
let titles: Awaited<ReturnType<typeof addTitles>>;

beforeEach(async () => {
  await db.delete(users);
  await db.delete(media);
  titles = await addTitles();
  [ada, grace, linus] = await Promise.all([
    signedInAs("Ada"),
    signedInAs("Grace"),
    signedInAs("Linus"),
  ]);
});

describe("inviting friends to a club", () => {
  const CLOSED: Parameters<Person["caller"]["clubs"]["create"]>[0] = {
    name: "Quiet Club",
    access: "invite_only",
    mediaTypes: ["book"],
  };

  it("lets a member invite a friend, who sees the club and is a member once they accept", async () => {
    const club = await ada.caller.clubs.create(CLOSED);
    await befriend(ada, grace);

    expect(await ada.caller.clubs.friendsToInvite({ id: club.id })).toEqual([
      { username: "grace", name: "Grace", picture: null, isMember: false, invited: false },
    ]);
    await ada.caller.clubs.invite({ id: club.id, username: "grace" });
    // Asking twice leaves one invitation.
    await ada.caller.clubs.invite({ id: club.id, username: "grace" });
    expect(await db.$count(clubInvites)).toBe(1);
    expect(await ada.caller.clubs.friendsToInvite({ id: club.id })).toMatchObject([
      { username: "grace", invited: true },
    ]);

    expect(await grace.caller.home.shell()).toMatchObject({ clubInvitations: 1 });
    expect(await grace.caller.clubs.invitations()).toEqual([
      {
        id: club.id,
        name: "Quiet Club",
        description: null,
        mediaTypes: ["book"],
        memberCount: 1,
        by: "ada",
        byName: "Ada",
        byPicture: null,
      },
    ]);
    // An invitation opens the door as the invite link does, and no further: no members listed.
    const seen = await grace.caller.clubs.get({ id: club.id });
    expect(seen).toMatchObject({
      isMember: false,
      canJoin: true,
      invitation: { by: "ada", byName: "Ada" },
      members: [],
      inviteCode: null,
    });
    await expect(grace.caller.clubs.picks({ id: club.id })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });

    await grace.caller.clubs.join({ id: club.id });

    expect(await grace.caller.clubs.get({ id: club.id })).toMatchObject({
      isMember: true,
      invitation: null,
      memberCount: 2,
    });
    expect(await db.$count(clubInvites)).toBe(0);
    expect(await grace.caller.home.shell()).toMatchObject({ clubInvitations: 0 });
    expect(await ada.caller.clubs.friendsToInvite({ id: club.id })).toMatchObject([
      { username: "grace", isMember: true, invited: false },
    ]);
  });

  it("lets an invitation be declined, which closes the club to them again", async () => {
    const club = await ada.caller.clubs.create(CLOSED);
    await befriend(ada, grace);
    await ada.caller.clubs.invite({ id: club.id, username: "grace" });

    await grace.caller.clubs.declineInvitation({ id: club.id });

    expect(await grace.caller.clubs.invitations()).toEqual([]);
    await expect(grace.caller.clubs.get({ id: club.id })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(grace.caller.clubs.join({ id: club.id })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("invites friends only: not a follower, not a stranger, and never across a block", async () => {
    const club = await ada.caller.clubs.create(CLOSED);
    // Linus follows Ada, but she does not follow him back.
    await linus.caller.follows.follow({ username: "ada" });
    await befriend(ada, grace);
    await grace.caller.safety.block({ username: "ada" });

    for (const username of ["linus", "grace", "nobody"]) {
      await expect(ada.caller.clubs.invite({ id: club.id, username })).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
    }
    expect(await ada.caller.clubs.friendsToInvite({ id: club.id })).toEqual([]);
    expect(await db.$count(clubInvites)).toBe(0);
  });

  it("lets any member invite, and nobody who is not one", async () => {
    const club = await ada.caller.clubs.create({ ...CLOSED, access: "public" });
    await befriend(grace, linus);

    await expect(
      grace.caller.clubs.invite({ id: club.id, username: "linus" }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(grace.caller.clubs.friendsToInvite({ id: club.id })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });

    await grace.caller.clubs.join({ id: club.id });
    await grace.caller.clubs.invite({ id: club.id, username: "linus" });

    expect(await linus.caller.clubs.invitations()).toMatchObject([{ id: club.id, by: "grace" }]);
  });

  it("keeps one person's invitations from another", async () => {
    const club = await ada.caller.clubs.create(CLOSED);
    await befriend(ada, grace);
    await ada.caller.clubs.invite({ id: club.id, username: "grace" });

    expect(await linus.caller.clubs.invitations()).toEqual([]);
    await linus.caller.clubs.declineInvitation({ id: club.id });
    expect(await db.$count(clubInvites)).toBe(1);
  });
});

describe("a club's details and its discussions", () => {
  it("ignores a banner sent by an older page, and lists media in the app's order", async () => {
    const club = await ada.caller.clubs.create({
      name: "Readers",
      access: "public",
      mediaTypes: ["book"],
      // A page from before banners were drawn from the media types may still send one.
      ...{ banner: "eclipse" },
    });
    expect(await ada.caller.clubs.get({ id: club.id })).not.toHaveProperty("banner");

    await ada.caller.clubs.update({
      id: club.id,
      name: "Slow Readers",
      access: "public",
      mediaTypes: ["book", "movie"],
    });

    expect(await ada.caller.clubs.mine()).toMatchObject([
      { name: "Slow Readers", mediaTypes: ["movie", "book"], discussionCount: 0 },
    ]);
  });

  it("links a discussion to one of the club's picks, and to nothing else", async () => {
    const club = await ada.caller.clubs.create({
      name: "Readers",
      access: "public",
      mediaTypes: ["book"],
    });
    await ada.caller.clubs.addPick({ id: club.id, mediaId: titles.dune });
    const opening = { clubId: club.id, title: "The spice", body: "Thoughts?" };

    await expect(
      ada.caller.discussions.start({ ...opening, mediaId: titles.hades }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    const { id } = await ada.caller.discussions.start({ ...opening, mediaId: titles.dune });

    expect(await grace.caller.discussions.list({ clubId: club.id })).toMatchObject([
      { id, about: { mediaId: titles.dune, title: "Dune", type: "book" } },
    ]);
    expect((await grace.caller.discussions.get({ id })).about).toMatchObject({
      mediaId: titles.dune,
      title: "Dune",
      type: "book",
      providerId: "OL893414W",
    });

    // The discussion outlives the pick, and the title itself.
    await db.delete(media);
    expect((await grace.caller.discussions.get({ id })).about).toBeNull();
  });

  it("picks a search result for a club, storing the title, if the club covers its kind", async () => {
    const films = await ada.caller.clubs.create({
      name: "Films",
      access: "public",
      mediaTypes: ["movie"],
    });
    const getMovie = vi.spyOn(tmdb, "getMovie");

    await expect(
      grace.caller.clubs.addFoundPick({ id: films.id, type: "movie", providerId: MATRIX }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      ada.caller.clubs.addFoundPick({ id: films.id, type: "tv", providerId: "95396" }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    // Refused before anything was asked of the provider or stored.
    expect(getMovie).not.toHaveBeenCalled();
    expect(await db.$count(media)).toBe(2);

    const { mediaId } = await ada.caller.clubs.addFoundPick({
      id: films.id,
      type: "movie",
      providerId: MATRIX,
    });
    await ada.caller.clubs.addFoundPick({ id: films.id, type: "movie", providerId: MATRIX });

    expect(await ada.caller.clubs.picks({ id: films.id })).toMatchObject([
      { mediaId, title: "The Matrix", addedBy: "ada" },
    ]);
  });
});

describe("lists for some kinds of title", () => {
  it("takes any title when it names no kind, and only its kinds when it does", async () => {
    const any = await ada.caller.lists.create({ name: "Everything" });
    const games = await ada.caller.lists.create({ name: "Games", mediaTypes: ["book", "game"] });
    expect(await ada.caller.lists.get({ id: any.id })).toMatchObject({ mediaTypes: [] });
    // Kept in the app's own order, whatever order they were sent in.
    expect(await ada.caller.lists.get({ id: games.id })).toMatchObject({
      mediaTypes: ["game", "book"],
    });

    await ada.caller.lists.addItem({ listId: any.id, mediaId: titles.hades });
    await ada.caller.lists.addItem({ listId: games.id, mediaId: titles.hades });
    await expect(
      ada.caller.lists.addFound({ listId: games.id, type: "movie", providerId: MATRIX }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(await db.$count(media)).toBe(2);

    const { mediaId } = await ada.caller.lists.addFound({
      listId: any.id,
      type: "movie",
      providerId: MATRIX,
    });
    expect((await ada.caller.lists.get({ id: any.id })).items.map((item) => item.mediaId)).toEqual([
      titles.hades,
      mediaId,
    ]);
    expect(await ada.caller.lists.forTitle({ mediaId: titles.hades })).toMatchObject([
      { name: "Everything", mediaTypes: [], contains: true },
      { name: "Games", contains: true },
    ]);
  });

  it("will not give up a kind while it holds titles of it", async () => {
    const list = await ada.caller.lists.create({ name: "Mixed", mediaTypes: ["game", "book"] });
    await ada.caller.lists.addItem({ listId: list.id, mediaId: titles.hades });

    await expect(
      ada.caller.lists.update({ id: list.id, name: "Mixed", mediaTypes: ["book"] }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    await ada.caller.lists.removeItem({ listId: list.id, mediaId: titles.hades });
    await ada.caller.lists.update({ id: list.id, name: "Books", mediaTypes: ["book"] });
    // Naming no kind opens it to everything again; leaving the field out changes nothing.
    await ada.caller.lists.update({ id: list.id, name: "Books still" });
    expect(await ada.caller.lists.get({ id: list.id })).toMatchObject({ mediaTypes: ["book"] });
    await ada.caller.lists.update({ id: list.id, name: "Open", mediaTypes: [] });
    await ada.caller.lists.addItem({ listId: list.id, mediaId: titles.hades });
  });

  it("only lets the owner add to a list by search", async () => {
    const list = await ada.caller.lists.create({ name: "Mine" });

    await expect(
      grace.caller.lists.addFound({ listId: list.id, type: "movie", providerId: MATRIX }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(await db.$count(media)).toBe(2);
  });
});

describe("the clubs on a person's profile", () => {
  async function startClubs() {
    const open = await grace.caller.clubs.create({
      name: "Open Shelf",
      access: "public",
      mediaTypes: ["book"],
    });
    const closed = await grace.caller.clubs.create({
      name: "Quiet Club",
      access: "invite_only",
      mediaTypes: ["game"],
    });
    return { open, closed };
  }

  it("shows a person's public clubs, and leaves invite-only ones out for anyone outside them", async () => {
    await startClubs();

    expect(await ada.caller.profiles.clubs({ username: "grace" })).toMatchObject([
      { name: "Open Shelf", access: "public", mediaTypes: ["book"], isMember: false },
    ]);
    expect(await ada.caller.profiles.stats({ username: "grace" })).toMatchObject({
      counts: { clubs: 1 },
    });
  });

  it("shows an invite-only club to someone who is a member of it too", async () => {
    const { closed } = await startClubs();
    const { inviteCode } = await grace.caller.clubs.resetInvite({ id: closed.id });
    await ada.caller.clubs.join({ id: closed.id, invite: inviteCode });

    expect(await ada.caller.profiles.clubs({ username: "grace" })).toMatchObject([
      { name: "Open Shelf", isMember: false },
      { name: "Quiet Club", access: "invite_only", isMember: true },
    ]);
    expect(await ada.caller.profiles.stats({ username: "grace" })).toMatchObject({
      counts: { clubs: 2 },
    });
    // Someone in neither still sees only the public one.
    expect(await linus.caller.profiles.clubs({ username: "grace" })).toMatchObject([
      { name: "Open Shelf" },
    ]);
  });

  it("shows a person every club on their own profile, or only the public ones when they ask", async () => {
    await startClubs();

    const all = await grace.caller.profiles.clubs({ username: "grace" });
    expect(all.map((club) => club.name)).toEqual(["Open Shelf", "Quiet Club"]);
    expect(await grace.caller.profiles.stats({ username: "grace" })).toMatchObject({
      counts: { clubs: 2 },
    });

    expect(await grace.caller.profiles.clubs({ username: "grace", asOthers: true })).toMatchObject([
      { name: "Open Shelf", isMember: true },
    ]);
    expect(await grace.caller.profiles.stats({ username: "grace", asOthers: true })).toMatchObject({
      counts: { clubs: 1 },
    });
  });

  it("finds nobody across a block, either way round", async () => {
    await startClubs();
    await ada.caller.safety.block({ username: "grace" });

    await expect(ada.caller.profiles.clubs({ username: "grace" })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(grace.caller.profiles.clubs({ username: "ada" })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });
});
