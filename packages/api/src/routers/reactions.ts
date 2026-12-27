import { TRPCError } from "@trpc/server";
import type { Database } from "@yousiverse/db";
import { clubReplies, clubThreads, reactions, reviewReplies } from "@yousiverse/db/schema";
import { and, eq, isNull, ne } from "drizzle-orm";
import { z } from "zod";
import { findLikeNews, type ReactionSubject, toTheirWriting } from "../reactions";
import { protectedProcedure, router } from "../trpc";
import { isBlockedBetween } from "../visibility";
import { requireMembership } from "./clubs";
import { requireReadableReview } from "./reviews";

export const REACTION_KINDS = ["review", "reply", "discussion", "post"] as const;
type Kind = (typeof REACTION_KINDS)[number];

const COLUMN: Record<Kind, ReactionSubject> = {
  review: "reviewId",
  reply: "reviewReplyId",
  discussion: "clubThreadId",
  post: "clubReplyId",
};

const notFound = () => new TRPCError({ code: "NOT_FOUND" });

/** Whoever wrote it, once the viewer is known to be allowed to read it. */
async function writerOf(db: Database, viewerId: string, kind: Kind, id: string) {
  switch (kind) {
    case "review":
      return (await requireReadableReview(db, viewerId, id)).userId;
    case "reply": {
      const [reply] = await db.select().from(reviewReplies).where(eq(reviewReplies.id, id));
      if (!reply) throw notFound();
      await requireReadableReview(db, viewerId, reply.reviewId);
      if (await isBlockedBetween(db, viewerId, reply.userId)) throw notFound();
      return reply.userId;
    }
    case "discussion": {
      const [thread] = await db.select().from(clubThreads).where(eq(clubThreads.id, id));
      if (!thread) throw notFound();
      await requireMembership(db, thread.clubId, viewerId);
      return thread.authorId;
    }
    case "post": {
      const [post] = await db
        .select({ authorId: clubReplies.authorId, clubId: clubThreads.clubId })
        .from(clubReplies)
        .innerJoin(clubThreads, eq(clubThreads.id, clubReplies.threadId))
        .where(eq(clubReplies.id, id));
      if (!post) throw notFound();
      await requireMembership(db, post.clubId, viewerId);
      return post.authorId;
    }
  }
}

export const reactionsRouter = router({
  set: protectedProcedure
    .input(
      z.object({
        kind: z.enum(REACTION_KINDS),
        id: z.uuid(),
        liked: z.boolean().nullable(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const recipientId = await writerOf(ctx.db, userId, input.kind, input.id);
      if (recipientId === userId) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "You can't like or dislike what you wrote",
        });
      }
      const column = COLUMN[input.kind];
      const { liked } = input;
      if (liked === null) {
        await ctx.db
          .delete(reactions)
          .where(and(eq(reactions[column], input.id), eq(reactions.userId, userId)));
        return;
      }
      // A choice that changes is news again; pressing the same one twice is not.
      await ctx.db
        .insert(reactions)
        .values({ userId, recipientId, [column]: input.id, liked })
        .onConflictDoUpdate({
          target: [reactions[column], reactions.userId],
          set: { liked, seenAt: null, createdAt: new Date() },
          setWhere: ne(reactions.liked, liked),
        });
    }),

  news: protectedProcedure.query(({ ctx }) => findLikeNews(ctx.db, ctx.session.user.id)),

  markSeen: protectedProcedure.mutation(async ({ ctx }) => {
    await ctx.db
      .update(reactions)
      .set({ seenAt: new Date() })
      .where(and(isNull(reactions.seenAt), toTheirWriting(ctx.session.user.id)));
  }),
});
