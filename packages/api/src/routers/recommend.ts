import { TRPCError } from "@trpc/server";
import type { Database } from "@yousiverse/db";
import { libraryEntries, media, profiles, titleRecommendations } from "@yousiverse/db/schema";
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { shownName, shownPicture } from "../people";
import { friendsOf } from "../recommendations/together";
import { hasPage, titleSummary, withPages } from "../titles";
import { protectedProcedure, router } from "../trpc";
import { notBlocked } from "../visibility";

/** The longest note sent with a recommendation, in characters. */
export const MAX_NOTE_LENGTH = 280;
/** The most friends one recommendation can go to at once. */
const MAX_FRIENDS_AT_ONCE = 10;
const MAX_SHOWN = 50;

/**
 * What a person's friends recommended to them and they have not dismissed, newest first: who,
 * the title, the note, whether they have been shown it (`isNew`), and its place in their own
 * library. Nothing from someone they have since blocked, or who blocked them.
 */
export async function findRecommended(db: Database, userId: string) {
  const found = await db
    .select({
      id: titleRecommendations.id,
      note: titleRecommendations.note,
      createdAt: titleRecommendations.createdAt,
      isNew: sql<boolean>`${titleRecommendations.seenAt} is null`,
      from: profiles.username,
      fromName: shownName,
      fromPicture: shownPicture,
      status: libraryEntries.status,
      ...titleSummary,
    })
    .from(titleRecommendations)
    .innerJoin(media, eq(media.id, titleRecommendations.mediaId))
    .innerJoin(profiles, eq(profiles.userId, titleRecommendations.fromId))
    .leftJoin(
      libraryEntries,
      and(eq(libraryEntries.userId, userId), eq(libraryEntries.mediaId, media.id)),
    )
    .where(
      and(
        eq(titleRecommendations.toId, userId),
        isNull(titleRecommendations.dismissedAt),
        notBlocked(userId, titleRecommendations.fromId),
        hasPage,
      ),
    )
    .orderBy(desc(titleRecommendations.createdAt), desc(titleRecommendations.id))
    .limit(MAX_SHOWN);
  return withPages(found);
}

/** One person recommending a title to their friends: "you should try this". */
export const recommendRouter = router({
  /**
   * Recommends a title to friends, with a few words if the person likes. Only friends (people
   * who follow each other) can be named; anyone else refuses the whole request. A friend who
   * was already sent this title by this person is passed over, so asking twice tells them once.
   * Answers with how many were newly sent.
   */
  send: protectedProcedure
    .input(
      z.object({
        mediaId: z.uuid(),
        usernames: z.array(z.string().max(100)).min(1).max(MAX_FRIENDS_AT_ONCE),
        note: z.string().trim().max(MAX_NOTE_LENGTH).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const fromId = ctx.session.user.id;
      const [[title], friends] = await Promise.all([
        ctx.db
          .select({ id: media.id })
          .from(media)
          .where(and(eq(media.id, input.mediaId), hasPage)),
        friendsOf(ctx.db, fromId),
      ]);
      if (!title) throw new TRPCError({ code: "NOT_FOUND", message: "No such title." });
      const named = [...new Set(input.usernames.map((username) => username.toLowerCase()))];
      const chosen = friends.filter((friend) => named.includes(friend.username));
      if (chosen.length < named.length) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "You can recommend a title only to your friends.",
        });
      }
      const sent = await ctx.db
        .insert(titleRecommendations)
        .values(
          chosen.map((friend) => ({
            fromId,
            toId: friend.userId,
            mediaId: title.id,
            note: input.note || null,
          })),
        )
        .onConflictDoNothing()
        .returning({ id: titleRecommendations.id });
      return { sent: sent.length };
    }),

  /** The friends the signed-in person has already recommended this title to, by username. */
  sentFor: protectedProcedure
    .input(z.object({ mediaId: z.uuid() }))
    .query(async ({ ctx, input }) => {
      const found = await ctx.db
        .select({ username: profiles.username })
        .from(titleRecommendations)
        .innerJoin(profiles, eq(profiles.userId, titleRecommendations.toId))
        .where(
          and(
            eq(titleRecommendations.fromId, ctx.session.user.id),
            eq(titleRecommendations.mediaId, input.mediaId),
          ),
        );
      return found.map((friend) => friend.username);
    }),

  /** What the signed-in person's friends recommended to them: see `findRecommended`. */
  received: protectedProcedure.query(({ ctx }) => findRecommended(ctx.db, ctx.session.user.id)),

  /** Hides recommendations the signed-in person received. The friend who sent them is not told. */
  dismiss: protectedProcedure
    .input(z.object({ ids: z.array(z.uuid()).min(1).max(MAX_SHOWN) }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db
        .update(titleRecommendations)
        .set({ dismissedAt: new Date() })
        .where(
          and(
            eq(titleRecommendations.toId, ctx.session.user.id),
            inArray(titleRecommendations.id, input.ids),
          ),
        );
    }),

  /** Puts a dismissed recommendation back: the Undo of `dismiss`. */
  restore: protectedProcedure.input(z.object({ id: z.uuid() })).mutation(async ({ ctx, input }) => {
    await ctx.db
      .update(titleRecommendations)
      .set({ dismissedAt: null })
      .where(
        and(
          eq(titleRecommendations.toId, ctx.session.user.id),
          eq(titleRecommendations.id, input.id),
        ),
      );
  }),

  /** Records that the signed-in person has been shown what was recommended to them. */
  markSeen: protectedProcedure.mutation(async ({ ctx }) => {
    await ctx.db
      .update(titleRecommendations)
      .set({ seenAt: new Date() })
      .where(
        and(
          eq(titleRecommendations.toId, ctx.session.user.id),
          isNull(titleRecommendations.seenAt),
        ),
      );
  }),
});
