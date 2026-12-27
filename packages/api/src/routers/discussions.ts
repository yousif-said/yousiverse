import { TRPCError } from "@trpc/server";
import type { Database } from "@yousiverse/db";
import { clubPicks, clubReplies, clubThreads, media, profiles } from "@yousiverse/db/schema";
import { and, asc, desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { findClubNews, markClubNewsSeen } from "../club-news";
import { shownName, shownPicture } from "../people";
import { reactionsTo } from "../reactions";
import { titleSummary, withPages } from "../titles";
import { protectedProcedure, router } from "../trpc";
import { notSuspended, shownClubReply } from "../visibility";
import { replyCount, requireMembership, requireVisibleClub } from "./clubs";

const MAX_THREADS_LISTED = 50;
const MAX_REPLIES_SHOWN = 500;

const threadId = z.uuid();
const title = z.string().trim().min(1).max(120);
const body = z.string().trim().min(1).max(5000);

async function findThread(db: Database, id: string) {
  const [thread] = await db
    .select()
    .from(clubThreads)
    .where(and(eq(clubThreads.id, id), notSuspended(clubThreads.authorId)));
  if (!thread) throw new TRPCError({ code: "NOT_FOUND" });
  return thread;
}

const ONLY_AUTHOR = "Only the member who wrote it can change it.";
const ONLY_AUTHOR_OR_OWNER = "Only the member who wrote it, or the club's admin, can delete it.";

export const discussionsRouter = router({
  news: protectedProcedure.query(({ ctx }) => findClubNews(ctx.db, ctx.session.user.id)),

  markSeen: protectedProcedure.mutation(({ ctx }) => markClubNewsSeen(ctx.db, ctx.session.user.id)),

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
      .where(and(eq(clubThreads.clubId, input.clubId), notSuspended(clubThreads.authorId)))
      .orderBy(desc(clubThreads.activeAt), desc(clubThreads.id))
      .limit(MAX_THREADS_LISTED);
    return threads.map((thread) => ({
      ...thread,
      about: thread.about ? (withPages([thread.about])[0] ?? null) : null,
    }));
  }),

  get: protectedProcedure.input(z.object({ id: threadId })).query(async ({ ctx, input }) => {
    const viewerId = ctx.session.user.id;
    const thread = await findThread(ctx.db, input.id);
    const { club, member } = await requireVisibleClub(ctx.db, thread.clubId, viewerId);
    const mayRemove = (authorId: string | null) =>
      member && viewerId !== undefined && (viewerId === authorId || viewerId === club.ownerId);
    const mayEdit = (authorId: string | null) => member && viewerId === authorId;

    const [[author], about, [given], replies] = await Promise.all([
      ctx.db
        .select({ username: profiles.username, name: shownName, picture: shownPicture })
        .from(profiles)
        .where(eq(profiles.userId, thread.authorId ?? "")),
      thread.mediaId
        ? ctx.db.select(titleSummary).from(media).where(eq(media.id, thread.mediaId))
        : [],
      ctx.db
        .select(reactionsTo("clubThreadId", clubThreads.id, viewerId))
        .from(clubThreads)
        .where(eq(clubThreads.id, thread.id)),
      ctx.db
        .select({
          id: clubReplies.id,
          parentId: clubReplies.parentId,
          body: clubReplies.body,
          authorId: clubReplies.authorId,
          author: profiles.username,
          authorName: shownName,
          authorPicture: shownPicture,
          createdAt: clubReplies.createdAt,
          editedAt: clubReplies.editedAt,
          ...reactionsTo("clubReplyId", clubReplies.id, viewerId),
        })
        .from(clubReplies)
        .leftJoin(profiles, eq(profiles.userId, clubReplies.authorId))
        .where(and(eq(clubReplies.threadId, thread.id), shownClubReply))
        .orderBy(asc(clubReplies.createdAt), asc(clubReplies.id))
        .limit(MAX_REPLIES_SHOWN),
    ]);
    return {
      id: thread.id,
      club: { id: club.id, name: club.name },
      title: thread.title,
      body: thread.body,
      about: withPages(about)[0] ?? null,
      author: author?.username ?? null,
      authorName: author?.name ?? null,
      authorPicture: author?.picture ?? null,
      createdAt: thread.createdAt,
      editedAt: thread.editedAt,
      likes: given?.likes ?? 0,
      dislikes: given?.dislikes ?? 0,
      liked: given?.liked ?? null,
      mine: thread.authorId === viewerId,
      canEdit: mayEdit(thread.authorId),
      canRemove: mayRemove(thread.authorId),
      isMember: member,
      replies: replies.map(({ authorId, ...reply }) => ({
        ...reply,
        mine: authorId === viewerId,
        canEdit: mayEdit(authorId),
        canRemove: mayRemove(authorId),
      })),
    };
  }),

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
            message: "Discussions can only be linked to a club pick",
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

  reply: protectedProcedure
    .input(z.object({ threadId, body, parentId: z.uuid().optional() }))
    .mutation(async ({ ctx, input }) => {
      const authorId = ctx.session.user.id;
      const { body: words, parentId } = input;
      const thread = await findThread(ctx.db, input.threadId);
      await requireMembership(ctx.db, thread.clubId, authorId);
      if (parentId) {
        const answered = and(
          eq(clubReplies.id, parentId),
          eq(clubReplies.threadId, thread.id),
          isNull(clubReplies.parentId),
          shownClubReply,
        );
        if ((await ctx.db.$count(clubReplies, answered)) === 0) {
          throw new TRPCError({ code: "NOT_FOUND", message: "That message isn't there anymore" });
        }
      }
      return ctx.db.transaction(async (tx) => {
        const [reply] = await tx
          .insert(clubReplies)
          .values({ threadId: thread.id, authorId, body: words, parentId })
          .returning({ id: clubReplies.id, createdAt: clubReplies.createdAt });
        if (!reply) throw new Error("Replying returned no row.");
        await tx
          .update(clubThreads)
          .set({ activeAt: reply.createdAt })
          .where(eq(clubThreads.id, thread.id));
        return { id: reply.id };
      });
    }),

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
