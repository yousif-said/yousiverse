import { db } from "@yousiverse/db";
import { clubReplies, clubThreads, profiles, users } from "@yousiverse/db/schema";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { anonymous, signedIn, signedInAs } from "./helpers";

type Person = Awaited<ReturnType<typeof signedInAs>>;

const OPENING = { title: "Chapter one", body: "What did everyone make of the house?" };

async function startClub(owner: Person, access: "public" | "invite_only" = "public") {
  const { id } = await owner.caller.clubs.create({
    name: "Slow Readers",
    access,
    mediaTypes: ["book"],
  });
  const { inviteCode } = await owner.caller.clubs.get({ id });
  return { id, invite: inviteCode ?? undefined };
}

describe("discussions", () => {
  beforeEach(async () => {
    await db.delete(users);
  });

  it("lets a member start a discussion, which the club then lists", async () => {
    const ada = await signedInAs("Ada");
    const club = await startClub(ada);

    const { id } = await ada.caller.discussions.start({ clubId: club.id, ...OPENING });

    expect(await signedIn.discussions.list({ clubId: club.id })).toEqual([
      {
        id,
        title: "Chapter one",
        author: "ada",
        authorName: "Ada",
        authorPicture: null,
        activeAt: expect.any(Date),
        replyCount: 0,
        about: null,
      },
    ]);
  });

  it("refuses to let anyone but a member start a discussion or reply", async () => {
    const ada = await signedInAs("Ada");
    const visitor = await signedInAs("Visitor");
    const club = await startClub(ada);
    const { id: threadId } = await ada.caller.discussions.start({ clubId: club.id, ...OPENING });

    await expect(
      anonymous.discussions.start({ clubId: club.id, ...OPENING }),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(
      visitor.caller.discussions.start({ clubId: club.id, ...OPENING }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      visitor.caller.discussions.reply({ threadId, body: "Me too." }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(anonymous.discussions.reply({ threadId, body: "Hi." })).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    expect(await db.select().from(clubThreads)).toHaveLength(1);
    expect(await db.select().from(clubReplies)).toHaveLength(0);
  });

  it("shows a discussion with its replies oldest first, to anyone for a public club", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    const club = await startClub(ada);
    await grace.caller.clubs.join({ id: club.id });
    const { id } = await ada.caller.discussions.start({ clubId: club.id, ...OPENING });
    await grace.caller.discussions.reply({ threadId: id, body: "  Unsettling.  " });
    await ada.caller.discussions.reply({ threadId: id, body: "Agreed." });

    const thread = await signedIn.discussions.get({ id });

    expect(thread).toMatchObject({
      id,
      club: { id: club.id, name: "Slow Readers" },
      title: "Chapter one",
      body: "What did everyone make of the house?",
      author: "ada",
      canRemove: false,
      isMember: false,
    });
    expect(thread.replies).toMatchObject([
      { body: "Unsettling.", author: "grace", canRemove: false },
      { body: "Agreed.", author: "ada", canRemove: false },
    ]);
    expect((await signedIn.discussions.list({ clubId: club.id }))[0]?.replyCount).toBe(2);
  });

  it("hides an invite-only club's discussions from everyone but its members", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    const visitor = await signedInAs("Visitor");
    const club = await startClub(ada, "invite_only");
    await grace.caller.clubs.join({ id: club.id, invite: club.invite });
    const { id } = await ada.caller.discussions.start({ clubId: club.id, ...OPENING });

    for (const outsider of [signedIn, visitor.caller]) {
      await expect(outsider.discussions.list({ clubId: club.id })).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
      await expect(outsider.discussions.get({ id })).rejects.toMatchObject({ code: "NOT_FOUND" });
    }
    await expect(
      visitor.caller.discussions.start({ clubId: club.id, ...OPENING }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      visitor.caller.discussions.reply({ threadId: id, body: "Hello?" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    expect(await grace.caller.discussions.get({ id })).toMatchObject({ isMember: true });
    expect(await grace.caller.discussions.list({ clubId: club.id })).toHaveLength(1);
  });

  it("stops showing an invite-only club's discussions to someone who leaves", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    const club = await startClub(ada, "invite_only");
    await grace.caller.clubs.join({ id: club.id, invite: club.invite });
    const { id } = await grace.caller.discussions.start({ clubId: club.id, ...OPENING });

    await grace.caller.clubs.leave({ id: club.id });

    await expect(grace.caller.discussions.get({ id })).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(await ada.caller.discussions.get({ id })).toMatchObject({ author: "grace" });
  });

  it("lists the most recently active discussion first", async () => {
    const ada = await signedInAs("Ada");
    const club = await startClub(ada);
    const older = await ada.caller.discussions.start({ clubId: club.id, ...OPENING });
    const newer = await ada.caller.discussions.start({
      clubId: club.id,
      title: "Chapter two",
      body: "The statues.",
    });
    await db
      .update(clubThreads)
      .set({ activeAt: new Date("2026-01-01") })
      .where(eq(clubThreads.id, older.id));
    await db
      .update(clubThreads)
      .set({ activeAt: new Date("2026-01-02") })
      .where(eq(clubThreads.id, newer.id));
    const titles = async () =>
      (await ada.caller.discussions.list({ clubId: club.id })).map((thread) => thread.title);
    expect(await titles()).toEqual(["Chapter two", "Chapter one"]);

    await ada.caller.discussions.reply({ threadId: older.id, body: "Back to this." });

    expect(await titles()).toEqual(["Chapter one", "Chapter two"]);
  });

  it("shows a club's most recently active discussion on its tile, to those who may see inside", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    const open = await startClub(ada);
    const closed = await startClub(ada, "invite_only");
    const older = await ada.caller.discussions.start({ clubId: open.id, ...OPENING });
    const newer = await ada.caller.discussions.start({
      clubId: open.id,
      title: "Chapter two",
      body: "And the statues?",
    });
    await db
      .update(clubThreads)
      .set({ activeAt: new Date("2020-01-01T00:00:00Z") })
      .where(eq(clubThreads.id, older.id));
    await ada.caller.discussions.start({ clubId: closed.id, title: "Members only", body: "Shh." });

    expect(await signedIn.clubs.discover()).toMatchObject([
      { id: open.id, discussionCount: 2, latestDiscussion: { id: newer.id, title: "Chapter two" } },
    ]);

    await ada.caller.discussions.reply({ threadId: older.id, body: "Back to this." });
    await ada.caller.discussions.reply({ threadId: older.id, body: "And again." });

    const listed = await grace.caller.clubs.discover();
    expect(listed).toMatchObject([
      { id: open.id, discussionCount: 2, latestDiscussion: { id: older.id, title: "Chapter one" } },
    ]);
    expect(JSON.stringify(listed)).not.toContain("Members only");
    expect(await grace.caller.clubs.mine()).toEqual([]);
    const mine = await ada.caller.clubs.mine();
    expect(mine.find((club) => club.id === closed.id)).toMatchObject({
      discussionCount: 1,
      latestDiscussion: { title: "Members only" },
    });
  });

  it("lets a reply be deleted by its author or the club's owner, and nobody else", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    const linus = await signedInAs("Linus");
    const club = await startClub(ada);
    await grace.caller.clubs.join({ id: club.id });
    await linus.caller.clubs.join({ id: club.id });
    const { id: threadId } = await ada.caller.discussions.start({ clubId: club.id, ...OPENING });
    const first = await grace.caller.discussions.reply({ threadId, body: "One." });
    const second = await grace.caller.discussions.reply({ threadId, body: "Two." });

    const seenBy = async (person: Person) =>
      (await person.caller.discussions.get({ id: threadId })).replies.map(
        (reply) => reply.canRemove,
      );
    expect(await seenBy(grace)).toEqual([true, true]);
    expect(await seenBy(ada)).toEqual([true, true]);
    expect(await seenBy(linus)).toEqual([false, false]);

    await expect(linus.caller.discussions.removeReply({ id: first.id })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await grace.caller.discussions.removeReply({ id: first.id });
    await ada.caller.discussions.removeReply({ id: second.id });

    expect((await ada.caller.discussions.get({ id: threadId })).replies).toEqual([]);
    await expect(ada.caller.discussions.removeReply({ id: second.id })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("puts a reply under the message it answers, one level deep", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    const club = await startClub(ada);
    await grace.caller.clubs.join({ id: club.id });
    const { id: threadId } = await ada.caller.discussions.start({ clubId: club.id, ...OPENING });
    const other = await ada.caller.discussions.start({ clubId: club.id, ...OPENING });
    const message = await grace.caller.discussions.reply({ threadId, body: "Unsettling." });

    const answer = { threadId, body: "How so?", parentId: message.id };
    const nested = await ada.caller.discussions.reply(answer);

    const { replies } = await ada.caller.discussions.get({ id: threadId });
    expect(replies.map(({ id, parentId }) => ({ id, parentId }))).toEqual([
      { id: message.id, parentId: null },
      { id: nested.id, parentId: message.id },
    ]);
    for (const wrong of [
      { ...answer, parentId: nested.id },
      { ...answer, threadId: other.id },
    ]) {
      await expect(ada.caller.discussions.reply(wrong)).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
    }

    await grace.caller.discussions.removeReply({ id: message.id });
    expect((await ada.caller.discussions.get({ id: threadId })).replies).toEqual([]);
  });

  it("hides what is under a suspended person's message along with it", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    const club = await startClub(ada);
    await grace.caller.clubs.join({ id: club.id });
    const { id: threadId } = await ada.caller.discussions.start({ clubId: club.id, ...OPENING });
    const { id: parentId } = await grace.caller.discussions.reply({ threadId, body: "Rude." });
    await ada.caller.discussions.reply({ threadId, body: "Please don't.", parentId });

    await db
      .update(profiles)
      .set({ suspendedAt: new Date() })
      .where(eq(profiles.userId, grace.user.id));

    expect((await ada.caller.discussions.get({ id: threadId })).replies).toEqual([]);
    expect((await ada.caller.discussions.list({ clubId: club.id }))[0]?.replyCount).toBe(0);
    await expect(
      ada.caller.discussions.reply({ threadId, body: "Still here?", parentId }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("lets only its author change a post, and marks it edited", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    const club = await startClub(ada);
    await grace.caller.clubs.join({ id: club.id });
    const { id } = await grace.caller.discussions.start({ clubId: club.id, ...OPENING });
    const reply = await grace.caller.discussions.reply({ threadId: id, body: "Frist." });

    expect(await grace.caller.discussions.get({ id })).toMatchObject({
      canEdit: true,
      editedAt: null,
      replies: [{ canEdit: true, editedAt: null }],
    });
    expect(await ada.caller.discussions.get({ id })).toMatchObject({
      canEdit: false,
      canRemove: true,
      replies: [{ canEdit: false, canRemove: true }],
    });
    const changed = { id, title: "Chapter two", body: "And the garden?" };
    await expect(ada.caller.discussions.edit(changed)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      ada.caller.discussions.editReply({ id: reply.id, body: "Mine now." }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    await grace.caller.discussions.edit(changed);
    await grace.caller.discussions.editReply({ id: reply.id, body: "First." });
    expect(await grace.caller.discussions.get({ id })).toMatchObject({
      title: "Chapter two",
      body: "And the garden?",
      editedAt: expect.any(Date),
      replies: [{ body: "First.", editedAt: expect.any(Date) }],
    });

    await grace.caller.clubs.leave({ id: club.id });
    await expect(grace.caller.discussions.edit(changed)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("lets a discussion be deleted, with its replies, by its author or the owner only", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    const linus = await signedInAs("Linus");
    const club = await startClub(ada);
    await grace.caller.clubs.join({ id: club.id });
    await linus.caller.clubs.join({ id: club.id });
    const mine = await grace.caller.discussions.start({ clubId: club.id, ...OPENING });
    const other = await grace.caller.discussions.start({ clubId: club.id, ...OPENING });
    await linus.caller.discussions.reply({ threadId: mine.id, body: "Reply." });

    await expect(linus.caller.discussions.remove({ id: mine.id })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    expect(await grace.caller.discussions.remove({ id: mine.id })).toEqual({ clubId: club.id });
    await ada.caller.discussions.remove({ id: other.id });

    expect(await db.select().from(clubThreads)).toHaveLength(0);
    expect(await db.select().from(clubReplies)).toHaveLength(0);
  });

  it("keeps a discussion when its author's account is deleted, with no name on it", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    const club = await startClub(ada);
    await grace.caller.clubs.join({ id: club.id });
    const { id } = await grace.caller.discussions.start({ clubId: club.id, ...OPENING });
    await grace.caller.discussions.reply({ threadId: id, body: "Mine too." });

    await db.delete(users).where(eq(users.id, grace.user.id));

    const thread = await ada.caller.discussions.get({ id });
    expect(thread).toMatchObject({ title: "Chapter one", author: null, canRemove: true });
    expect(thread.replies).toMatchObject([{ body: "Mine too.", author: null }]);
  });

  it("deletes a club's discussions with the club", async () => {
    const ada = await signedInAs("Ada");
    const club = await startClub(ada);
    const { id } = await ada.caller.discussions.start({ clubId: club.id, ...OPENING });
    await ada.caller.discussions.reply({ threadId: id, body: "Anyone?" });

    await ada.caller.clubs.remove({ id: club.id });

    expect(await db.select().from(clubThreads)).toHaveLength(0);
    expect(await db.select().from(clubReplies)).toHaveLength(0);
  });

  it("refuses an empty or overlong post", async () => {
    const ada = await signedInAs("Ada");
    const club = await startClub(ada);
    const { id: threadId } = await ada.caller.discussions.start({ clubId: club.id, ...OPENING });

    await expect(
      ada.caller.discussions.start({ clubId: club.id, title: "   ", body: "Text" }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(
      ada.caller.discussions.start({ clubId: club.id, title: "x".repeat(121), body: "Text" }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(ada.caller.discussions.reply({ threadId, body: "  " })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    await expect(
      ada.caller.discussions.reply({ threadId, body: "x".repeat(5001) }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("answers not found for a discussion that does not exist", async () => {
    const id = crypto.randomUUID();
    const ada = await signedInAs("Ada");

    await expect(signedIn.discussions.get({ id })).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(ada.caller.discussions.reply({ threadId: id, body: "?" })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(ada.caller.discussions.remove({ id })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("tells a member what others posted in their clubs, until they have looked", async () => {
    const ada = await signedInAs("Ada");
    const grace = await signedInAs("Grace");
    const visitor = await signedInAs("Visitor");
    const club = await startClub(ada);
    await grace.caller.clubs.join({ id: club.id });
    const { id: threadId } = await ada.caller.discussions.start({ clubId: club.id, ...OPENING });

    expect(await ada.caller.discussions.news()).toEqual([]);
    expect(await ada.caller.home.shell()).toMatchObject({ newClubPosts: 0 });
    expect(await visitor.caller.discussions.news()).toEqual([]);
    expect(await grace.caller.discussions.news()).toMatchObject([
      { id: threadId, title: "Chapter one", newPosts: 1, club: { id: club.id } },
    ]);
    expect(await grace.caller.home.shell()).toMatchObject({ newClubPosts: 1 });

    await grace.caller.discussions.markSeen();
    expect(await grace.caller.discussions.news()).toMatchObject([{ id: threadId, newPosts: 0 }]);
    expect(await grace.caller.home.shell()).toMatchObject({ newClubPosts: 0 });

    await grace.caller.discussions.reply({ threadId, body: "It felt endless." });
    expect(await ada.caller.discussions.news()).toMatchObject([{ id: threadId, newPosts: 1 }]);
    expect(await grace.caller.discussions.news()).toMatchObject([{ id: threadId, newPosts: 0 }]);
    await expect(anonymous.discussions.news()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });
});
