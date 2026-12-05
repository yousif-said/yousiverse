import { TRPCError } from "@trpc/server";
import type { Database } from "@yousiverse/db";
import { clubPicks, clubReplies, clubThreads, media, profiles } from "@yousiverse/db/schema";
import { and, asc, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { findClubNews, markClubNewsSeen } from "../club-news";
import { shownName, shownPicture } from "../people";
import { titleSummary, withPages } from "../titles";
import { protectedProcedure, router } from "../trpc";
import { replyCount, requireMembership, requireVisibleClub } from "./clubs";

const MAX_THREADS_LISTED = 50;
const MAX_REPLIES_SHOWN = 500;

const threadId = z.uuid();
const title = z.string().trim().min(1).max(120);
const body = z.string().trim().min(1).max(5000);

async function findThread(db: Database, id: string) {
  const [thread] = await db.select().from(clubThreads).where(eq(clubThreads.id, id));
  if (!thread) throw new TRPCError({ code: "NOT_FOUND" });
  return thread;
}

const ONLY_AUTHOR = "Only the member who wrote it can change it.";
const ONLY_AUTHOR_OR_OWNER = "Only the member who wrote it, or the club's admin, can delete it.";

export const discussionsRouter = router({
  /**
   * The discussions in the signed-in person's clubs that other members posted in over the last
   * two weeks, each with how many posts are new since they last looked.
   */
  news: protectedProcedure.query(({ ctx }) => findClubNews(ctx.db, ctx.session.user.id)),

  /** Marks what the signed-in person's clubs posted as shown to them. */
  markSeen: protectedProcedure.mutation(({ ctx }) => markClubNewsSeen(ctx.db, ctx.session.user.id)),

  /**
   * A club's discussions, the most recently active first. Anyone can read a public club's;
   * an invite-only club's are for its members.
   */
  list: protectedProcedure.input(z.object({ clubId: z.uuid() })).query(async ({ ctx, input }) => {
    await requireVisibleClub(ctx.db, input.clubId, ctx.session.user.id);
    const threads = await ctx.db
      .select({
        id: clubThreads.id,
        title: clubThreads.title,
        author: profiles.username,
        authorName: shownName,
        authorPicture: shownPicture,
        activeAt: clubThreads.activeAt,
        replyCount,
        about: titleSummary,
      })
      .from(clubThreads)
      .leftJoin(profiles, eq(profiles.userId, clubThreads.authorId))
      .leftJoin(media, eq(media.id, clubThreads.mediaId))
      .where(eq(clubThreads.clubId, input.clubId))
      .orderBy(desc(clubThreads.activeAt), desc(clubThreads.id))
      .limit(MAX_THREADS_LISTED);
    return threads.map((thread) => ({
      ...thread,
      /** The pick it is about, ready to draw and link, if it is about one. */
      about: thread.about ? (withPages([thread.about])[0] ?? null) : null,
    }));
  }),

  /** One discussion with its replies, oldest first. */
  get: protectedProcedure.input(z.object({ id: threadId })).query(async ({ ctx, input }) => {
    const viewerId = ctx.session.user.id;
    const thread = await findThread(ctx.db, input.id);
    const { club, member } = await requireVisibleClub(ctx.db, thread.clubId, viewerId);
    const mayRemove = (authorId: string | null) =>
      member && viewerId !== undefined && (viewerId === authorId || viewerId === club.ownerId);
    // A post is its author's words: the club's admin may delete it, never rewrite it.
    const mayEdit = (authorId: string | null) => member && viewerId === authorId;

    const [[author], about, replies] = await Promise.all([
      ctx.db
        .select({ username: profiles.username, name: shownName, picture: shownPicture })
        .from(profiles)
        .where(eq(profiles.userId, thread.authorId ?? "")),
      thread.mediaId
        ? ctx.db.select(titleSummary).from(media).where(eq(media.id, thread.mediaId))
        : [],
      ctx.db
        .select({
          id: clubReplies.id,
          body: clubReplies.body,
          authorId: clubReplies.authorId,
          author: profiles.username,
          authorName: shownName,
          authorPicture: shownPicture,
          createdAt: clubReplies.createdAt,
          editedAt: clubReplies.editedAt,
        })
        .from(clubReplies)
        .leftJoin(profiles, eq(profiles.userId, clubReplies.authorId))
        .where(eq(clubReplies.threadId, thread.id))
        .orderBy(asc(clubReplies.createdAt), asc(clubReplies.id))
        .limit(MAX_REPLIES_SHOWN),
    ]);
    return {
      id: thread.id,
      club: { id: club.id, name: club.name },
      title: thread.title,
      body: thread.body,
      /** The title the discussion is about, ready to draw and link, if it is about one. */
      about: withPages(about)[0] ?? null,
      author: author?.username ?? null,
      authorName: author?.name ?? null,
      authorPicture: author?.picture ?? null,
      createdAt: thread.createdAt,
      editedAt: thread.editedAt,
      canEdit: mayEdit(thread.authorId),
      canRemove: mayRemove(thread.authorId),
      /** Whether the viewer is a member, and so may reply. */
      isMember: member,
      replies: replies.map(({ authorId, ...reply }) => ({
        ...reply,
        canEdit: mayEdit(authorId),
        canRemove: mayRemove(authorId),
      })),
    };
  }),

  /**
   * Starts a discussion in a club the signed-in person belongs to. It can be about one of the
   * club's picks, which its page then shows and links.
   */
  start: protectedProcedure
    .input(
      z.object({
        clubId: z.uuid(),
        title,
        body,
        mediaId: z.uuid().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const authorId = ctx.session.user.id;
      await requireMembership(ctx.db, input.clubId, authorId);
      if (input.mediaId) {
        const picked = await ctx.db.$count(
          clubPicks,
          and(eq(clubPicks.clubId, input.clubId), eq(clubPicks.mediaId, input.mediaId)),
        );
        if (picked === 0) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "A discussion can be about one of the club's picks.",
          });
        }
      }
      const [thread] = await ctx.db
        .insert(clubThreads)
        .values({ ...input, authorId })
        .returning({ id: clubThreads.id });
      if (!thread) throw new Error("Starting a discussion returned no row.");
      return thread;
    }),

  /** Replies to a discussion, which moves it to the top of its club's list. */
  reply: protectedProcedure.input(z.object({ threadId, body })).mutation(async ({ ctx, input }) => {
    const authorId = ctx.session.user.id;
    const thread = await findThread(ctx.db, input.threadId);
    await requireMembership(ctx.db, thread.clubId, authorId);
    return ctx.db.transaction(async (tx) => {
      const [reply] = await tx
        .insert(clubReplies)
        .values({ threadId: thread.id, authorId, body: input.body })
        .returning({ id: clubReplies.id, createdAt: clubReplies.createdAt });
      if (!reply) throw new Error("Replying returned no row.");
      await tx
        .update(clubThreads)
        .set({ activeAt: reply.createdAt })
        .where(eq(clubThreads.id, thread.id));
      return { id: reply.id };
    });
  }),

  /** Changes a discussion's title and opening post. Only for its author, while still a member. */
  edit: protectedProcedure
    .input(z.object({ id: threadId, title, body }))
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const thread = await findThread(ctx.db, input.id);
      await requireMembership(ctx.db, thread.clubId, userId);
      if (thread.authorId !== userId) {
        throw new TRPCError({ code: "FORBIDDEN", message: ONLY_AUTHOR });
      }
      await ctx.db
        .update(clubThreads)
        .set({ title: input.title, body: input.body, editedAt: new Date() })
        .where(eq(clubThreads.id, thread.id));
    }),

  /** Changes one reply. Only for its author, while still a member. */
  editReply: protectedProcedure
    .input(z.object({ id: z.uuid(), body }))
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const [reply] = await ctx.db.select().from(clubReplies).where(eq(clubReplies.id, input.id));
      if (!reply) throw new TRPCError({ code: "NOT_FOUND" });
      const thread = await findThread(ctx.db, reply.threadId);
      await requireMembership(ctx.db, thread.clubId, userId);
      if (reply.authorId !== userId) {
        throw new TRPCError({ code: "FORBIDDEN", message: ONLY_AUTHOR });
      }
      await ctx.db
        .update(clubReplies)
        .set({ body: input.body, editedAt: new Date() })
        .where(eq(clubReplies.id, reply.id));
    }),

  /** Deletes a discussion and its replies. For its author or the club's owner. */
  remove: protectedProcedure.input(z.object({ id: threadId })).mutation(async ({ ctx, input }) => {
    const userId = ctx.session.user.id;
    const thread = await findThread(ctx.db, input.id);
    const club = await requireMembership(ctx.db, thread.clubId, userId);
    if (club.ownerId !== userId && thread.authorId !== userId) {
      throw new TRPCError({ code: "FORBIDDEN", message: ONLY_AUTHOR_OR_OWNER });
    }
    await ctx.db.delete(clubThreads).where(eq(clubThreads.id, thread.id));
    return { clubId: club.id };
  }),

  /** Deletes one reply. For its author or the club's owner. */
  removeReply: protectedProcedure
    .input(z.object({ id: z.uuid() }))
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const [reply] = await ctx.db.select().from(clubReplies).where(eq(clubReplies.id, input.id));
      if (!reply) throw new TRPCError({ code: "NOT_FOUND" });
      const thread = await findThread(ctx.db, reply.threadId);
      const club = await requireMembership(ctx.db, thread.clubId, userId);
      if (club.ownerId !== userId && reply.authorId !== userId) {
        throw new TRPCError({ code: "FORBIDDEN", message: ONLY_AUTHOR_OR_OWNER });
      }
      await ctx.db.delete(clubReplies).where(eq(clubReplies.id, reply.id));
    }),
});
