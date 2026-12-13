import { TRPCError } from "@trpc/server";
import type { Database } from "@yousiverse/db";
import {
  blocks,
  follows,
  media,
  memberRoles,
  profiles,
  reports,
  reviewReplies,
  reviews,
  users,
} from "@yousiverse/db/schema";
import { and, desc, eq, isNull, ne, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import { adminEmails } from "../env";
import { shownPicture } from "../people";
import { setPicture } from "../pictures";
import { adminProcedure, ownerProcedure, protectedProcedure, router } from "../trpc";
import { notBlocked, visibleToOthers } from "../visibility";
import { profileOf, requireProfileOwner } from "./profiles";

const MAX_REPORTS_SHOWN = 200;
const MAX_OPEN_REPORTS_PER_PERSON = 20;
const reason = z.string().trim().min(1).max(1000);

/**
 * Finds a person by username whoever is asking. Blocking and unblocking cannot use the lookup
 * the rest of the app does, which finds nobody once a block is in place.
 */
async function findPerson(db: Database, username: string) {
  const [person] = await db
    .select({ userId: profiles.userId })
    .from(profiles)
    .where(eq(profiles.username, username.toLowerCase()));
  if (!person) throw new TRPCError({ code: "NOT_FOUND" });
  return person.userId;
}

/** The same, refusing the viewer's own username. */
async function requireOther(db: Database, username: string, viewerId: string) {
  const userId = await findPerson(db, username);
  if (userId === viewerId) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "That is your own account." });
  }
  return userId;
}

export const safetyRouter = router({
  /**
   * Blocks a person. From then on neither follows the other, and neither is shown the other's
   * profile, reviews, lists, or activity. Blocking twice changes nothing.
   */
  block: protectedProcedure.input(profileOf).mutation(async ({ ctx, input }) => {
    const viewerId = ctx.session.user.id;
    const otherId = await requireOther(ctx.db, input.username, viewerId);
    await ctx.db.transaction(async (tx) => {
      await tx
        .insert(blocks)
        .values({ blockerId: viewerId, blockedId: otherId })
        .onConflictDoNothing();
      await tx
        .delete(follows)
        .where(
          or(
            and(eq(follows.followerId, viewerId), eq(follows.followedId, otherId)),
            and(eq(follows.followerId, otherId), eq(follows.followedId, viewerId)),
          ),
        );
    });
  }),

  /** Lifts the signed-in person's block. The follows it removed do not come back. */
  unblock: protectedProcedure.input(profileOf).mutation(async ({ ctx, input }) => {
    const otherId = await findPerson(ctx.db, input.username);
    await ctx.db
      .delete(blocks)
      .where(and(eq(blocks.blockerId, ctx.session.user.id), eq(blocks.blockedId, otherId)));
  }),

  /** The people the signed-in person has blocked, most recent first. */
  blocked: protectedProcedure.query(({ ctx }) =>
    ctx.db
      .select({ username: profiles.username, name: users.name, picture: shownPicture })
      .from(blocks)
      .innerJoin(users, eq(users.id, blocks.blockedId))
      .innerJoin(profiles, eq(profiles.userId, blocks.blockedId))
      .where(eq(blocks.blockerId, ctx.session.user.id))
      .orderBy(desc(blocks.createdAt)),
  ),

  /**
   * Asks the reviewers to look at a person, one review, or a person's picture. A review's words,
   * or the picture, are kept with the report as they were. Answers TOO_MANY_REQUESTS once a
   * person has many reports still open.
   */
  report: protectedProcedure
    .input(
      z.discriminatedUnion("subject", [
        z.object({ subject: z.literal("person"), username: z.string().max(100), reason }),
        z.object({ subject: z.literal("review"), reviewId: z.uuid(), reason }),
        z.object({ subject: z.literal("picture"), username: z.string().max(100), reason }),
        z.object({ subject: z.literal("reply"), replyId: z.uuid(), reason }),
      ]),
    )
    .mutation(async ({ ctx, input }) => {
      const reporterId = ctx.session.user.id;
      const open = await ctx.db.$count(
        reports,
        and(eq(reports.reporterId, reporterId), isNull(reports.resolvedAt)),
      );
      if (open >= MAX_OPEN_REPORTS_PER_PERSON) {
        throw new TRPCError({
          code: "TOO_MANY_REQUESTS",
          message: "You have many reports waiting to be read. Wait until some have been.",
        });
      }

      if (input.subject === "person") {
        const aboutUserId = await requireOther(ctx.db, input.username, reporterId);
        await ctx.db
          .insert(reports)
          .values({ reporterId, subject: "person", aboutUserId, reason: input.reason });
        return;
      }
      if (input.subject === "picture") {
        const aboutUserId = await requireProfileOwner(ctx.db, input.username, reporterId);
        const [about] = await ctx.db
          .select({ picture: shownPicture })
          .from(profiles)
          .where(eq(profiles.userId, aboutUserId));
        if (aboutUserId === reporterId || !about?.picture) {
          throw new TRPCError({ code: "NOT_FOUND" });
        }
        await ctx.db.insert(reports).values({
          reporterId,
          subject: "picture",
          aboutUserId,
          quoted: about.picture,
          reason: input.reason,
        });
        return;
      }
      if (input.subject === "reply") {
        // Only a reply the reporter can read: one under a review they may see, by someone
        // neither has blocked.
        const [reply] = await ctx.db
          .select({
            id: reviewReplies.id,
            userId: reviewReplies.userId,
            reviewId: reviewReplies.reviewId,
            body: reviewReplies.body,
          })
          .from(reviewReplies)
          .innerJoin(reviews, eq(reviews.id, reviewReplies.reviewId))
          .where(
            and(
              eq(reviewReplies.id, input.replyId),
              ne(reviewReplies.userId, reporterId),
              notBlocked(reporterId, reviewReplies.userId),
              or(
                eq(reviews.userId, reporterId),
                visibleToOthers(reporterId, reviews.userId, reviews.visibility),
              ),
            ),
          );
        if (!reply) throw new TRPCError({ code: "NOT_FOUND" });
        await ctx.db.insert(reports).values({
          reporterId,
          subject: "reply",
          aboutUserId: reply.userId,
          reviewId: reply.reviewId,
          replyId: reply.id,
          quoted: reply.body,
          reason: input.reason,
        });
        return;
      }
      const [review] = await ctx.db
        .select({ id: reviews.id, userId: reviews.userId, body: reviews.body })
        .from(reviews)
        .where(eq(reviews.id, input.reviewId));
      if (!review || review.userId === reporterId) throw new TRPCError({ code: "NOT_FOUND" });
      await ctx.db.insert(reports).values({
        reporterId,
        subject: "review",
        aboutUserId: review.userId,
        reviewId: review.id,
        quoted: review.body,
        reason: input.reason,
      });
    }),

  /** Every report, the ones still open first and then the newest. For reviewers. */
  reports: adminProcedure.query(async ({ ctx }) => {
    const reporter = alias(profiles, "reporter");
    const found = await ctx.db
      .select({
        id: reports.id,
        subject: reports.subject,
        reason: reports.reason,
        quoted: reports.quoted,
        createdAt: reports.createdAt,
        resolvedAt: reports.resolvedAt,
        // Null once that person's account is gone.
        about: profiles.username,
        aboutName: users.name,
        /** For a report about a picture: whether it is still the one they show. */
        pictureStillShown: sql<boolean>`${reports.subject} = 'picture' and ${reports.quoted} = ${shownPicture}`,
        reporter: reporter.username,
        /** The reported review, while it still exists, with where to read it. */
        reviewId: reviews.id,
        /** The reported reply, while it still exists. */
        replyId: reviewReplies.id,
        titleType: media.type,
        titleProviderId: media.providerId,
        title: media.title,
      })
      .from(reports)
      .leftJoin(users, eq(users.id, reports.aboutUserId))
      .leftJoin(profiles, eq(profiles.userId, reports.aboutUserId))
      .leftJoin(reporter, eq(reporter.userId, reports.reporterId))
      .leftJoin(reviews, eq(reviews.id, reports.reviewId))
      .leftJoin(reviewReplies, eq(reviewReplies.id, reports.replyId))
      .leftJoin(media, eq(media.id, reviews.mediaId))
      .orderBy(sql`${reports.resolvedAt} is not null`, desc(reports.createdAt))
      .limit(MAX_REPORTS_SHOWN);
    return found;
  }),

  /**
   * Closes a report. `removeReview` also deletes the review it was about, which closes every
   * other open report about that review too; `removeReply` does the same for a reply. `removePicture` puts the person reported back to
   * their initials, if the picture reported is still the one they show (an upload is deleted),
   * and closes every other open report about their picture.
   */
  resolve: adminProcedure
    .input(
      z.object({
        id: z.uuid(),
        removeReview: z.boolean().optional(),
        removeReply: z.boolean().optional(),
        removePicture: z.boolean().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const [report] = await ctx.db
        .select({
          id: reports.id,
          subject: reports.subject,
          reviewId: reports.reviewId,
          replyId: reports.replyId,
          aboutUserId: reports.aboutUserId,
          quoted: reports.quoted,
        })
        .from(reports)
        .where(eq(reports.id, input.id));
      if (!report) throw new TRPCError({ code: "NOT_FOUND" });

      const resolved = { resolvedAt: new Date(), resolvedBy: ctx.session.user.id };
      const aboutPicture = report.subject === "picture" && report.aboutUserId;
      if (input.removePicture && aboutPicture) {
        const [about] = await ctx.db
          .select({ picture: shownPicture })
          .from(profiles)
          .where(eq(profiles.userId, aboutPicture));
        if (about && about.picture === report.quoted) {
          await setPicture(ctx.db, aboutPicture, { kind: "initials" });
        }
      }
      await ctx.db.transaction(async (tx) => {
        if (input.removeReply && report.subject === "reply" && report.replyId) {
          await tx.delete(reviewReplies).where(eq(reviewReplies.id, report.replyId));
          await tx
            .update(reports)
            .set(resolved)
            .where(and(eq(reports.replyId, report.replyId), isNull(reports.resolvedAt)));
        }
        // A report about a reply names the review it is under, which is not what was reported.
        if (input.removeReview && report.subject === "review" && report.reviewId) {
          await tx.delete(reviews).where(eq(reviews.id, report.reviewId));
          await tx
            .update(reports)
            .set(resolved)
            .where(and(eq(reports.reviewId, report.reviewId), isNull(reports.resolvedAt)));
        }
        if (input.removePicture && aboutPicture) {
          await tx
            .update(reports)
            .set(resolved)
            .where(
              and(
                eq(reports.subject, "picture"),
                eq(reports.aboutUserId, aboutPicture),
                isNull(reports.resolvedAt),
              ),
            );
        }
        await tx.update(reports).set(resolved).where(eq(reports.id, report.id));
      });
    }),

  /** How many reports are still open, for the reviewers' way in. */
  openReports: adminProcedure.query(({ ctx }) =>
    ctx.db.$count(reports, isNull(reports.resolvedAt)),
  ),

  /** The people the owner has made reviewers. For the owner. */
  reviewers: ownerProcedure.query(({ ctx }) =>
    ctx.db
      .select({ username: profiles.username, name: users.name, picture: shownPicture })
      .from(profiles)
      .innerJoin(users, eq(users.id, profiles.userId))
      .where(eq(profiles.role, "reviewer"))
      .orderBy(profiles.username),
  ),

  /**
   * Fails on purpose, the way an unplanned fault would, so the owner can see that error
   * reports reach them. It changes nothing.
   */
  failOnPurpose: ownerProcedure.mutation(() => {
    throw new Error("A test error, sent on purpose from the Review page.");
  }),

  /** Makes a person a reviewer, or an ordinary member again. For the owner. */
  setRole: ownerProcedure
    .input(profileOf.extend({ role: z.enum(memberRoles) }))
    .mutation(async ({ ctx, input }) => {
      const [person] = await ctx.db
        .select({ userId: profiles.userId, email: users.email })
        .from(profiles)
        .innerJoin(users, eq(users.id, profiles.userId))
        .where(eq(profiles.username, input.username.toLowerCase()));
      if (!person) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Nobody has that username." });
      }
      if (adminEmails.has(person.email.toLowerCase())) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "The owner can already do everything a reviewer can.",
        });
      }
      await ctx.db
        .update(profiles)
        .set({ role: input.role })
        .where(eq(profiles.userId, person.userId));
    }),
});
