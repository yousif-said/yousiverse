import { TRPCError } from "@trpc/server";
import type { Database } from "@yousiverse/db";
import {
  blocks,
  clubs,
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
import { setClubPicture, setPicture } from "../pictures";
import { adminProcedure, ownerProcedure, protectedProcedure, router } from "../trpc";
import { notBlocked, visibleToOthers } from "../visibility";
import { requireVisibleClub } from "./clubs";
import { profileOf, requireProfileOwner } from "./profiles";

const MAX_REPORTS_SHOWN = 200;
const MAX_OPEN_REPORTS_PER_PERSON = 20;
const reason = z.string().trim().min(1).max(1000);

async function findPerson(db: Database, username: string) {
  const [person] = await db
    .select({ userId: profiles.userId })
    .from(profiles)
    .where(eq(profiles.username, username.toLowerCase()));
  if (!person) throw new TRPCError({ code: "NOT_FOUND" });
  return person.userId;
}

async function requireOther(db: Database, username: string, viewerId: string) {
  const userId = await findPerson(db, username);
  if (userId === viewerId) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "You can't do that to your own account" });
  }
  return userId;
}

export const safetyRouter = router({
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

  unblock: protectedProcedure.input(profileOf).mutation(async ({ ctx, input }) => {
    const otherId = await findPerson(ctx.db, input.username);
    await ctx.db
      .delete(blocks)
      .where(and(eq(blocks.blockerId, ctx.session.user.id), eq(blocks.blockedId, otherId)));
  }),

  blocked: protectedProcedure.query(({ ctx }) =>
    ctx.db
      .select({ username: profiles.username, name: users.name, picture: shownPicture })
      .from(blocks)
      .innerJoin(users, eq(users.id, blocks.blockedId))
      .innerJoin(profiles, eq(profiles.userId, blocks.blockedId))
      .where(eq(blocks.blockerId, ctx.session.user.id))
      .orderBy(desc(blocks.createdAt)),
  ),

  report: protectedProcedure
    .input(
      z.discriminatedUnion("subject", [
        z.object({ subject: z.literal("person"), username: z.string().max(100), reason }),
        z.object({ subject: z.literal("review"), reviewId: z.uuid(), reason }),
        z.object({ subject: z.literal("picture"), username: z.string().max(100), reason }),
        z.object({ subject: z.literal("reply"), replyId: z.uuid(), reason }),
        z.object({ subject: z.literal("club_picture"), clubId: z.uuid(), reason }),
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
          message: "You have too many open reports. Wait until some are reviewed.",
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
      if (input.subject === "club_picture") {
        const { club } = await requireVisibleClub(ctx.db, input.clubId, reporterId);
        if (club.ownerId === reporterId || !club.pictureUrl) {
          throw new TRPCError({ code: "NOT_FOUND" });
        }
        await ctx.db.insert(reports).values({
          reporterId,
          subject: "club_picture",
          aboutUserId: club.ownerId,
          clubId: club.id,
          quoted: club.pictureUrl,
          reason: input.reason,
        });
        return;
      }
      if (input.subject === "reply") {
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
        about: profiles.username,
        aboutName: users.name,
        pictureStillShown: sql<boolean>`coalesce(case ${reports.subject}
          when 'picture' then ${reports.quoted} = ${shownPicture}
          when 'club_picture' then ${reports.quoted} = ${clubs.pictureUrl}
        end, false)`,
        clubName: clubs.name,
        reporter: reporter.username,
        reviewId: reviews.id,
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
      .leftJoin(clubs, eq(clubs.id, reports.clubId))
      .orderBy(sql`${reports.resolvedAt} is not null`, desc(reports.createdAt))
      .limit(MAX_REPORTS_SHOWN);
    return found;
  }),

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
          clubId: reports.clubId,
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
      const aboutClub = report.subject === "club_picture" && report.clubId;
      if (input.removePicture && aboutClub) {
        const [club] = await ctx.db
          .select({ pictureUrl: clubs.pictureUrl })
          .from(clubs)
          .where(eq(clubs.id, aboutClub));
        if (club && club.pictureUrl === report.quoted) {
          await setClubPicture(ctx.db, aboutClub, { kind: "none" });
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
        if (input.removePicture && aboutClub) {
          await tx
            .update(reports)
            .set(resolved)
            .where(
              and(
                eq(reports.subject, "club_picture"),
                eq(reports.clubId, aboutClub),
                isNull(reports.resolvedAt),
              ),
            );
        }
        await tx.update(reports).set(resolved).where(eq(reports.id, report.id));
      });
    }),

  openReports: adminProcedure.query(({ ctx }) =>
    ctx.db.$count(reports, isNull(reports.resolvedAt)),
  ),

  reviewers: ownerProcedure.query(({ ctx }) =>
    ctx.db
      .select({ username: profiles.username, name: users.name, picture: shownPicture })
      .from(profiles)
      .innerJoin(users, eq(users.id, profiles.userId))
      .where(eq(profiles.role, "reviewer"))
      .orderBy(profiles.username),
  ),

  failOnPurpose: ownerProcedure.mutation(() => {
    throw new Error("A test error, sent on purpose from the Review page.");
  }),

  setRole: ownerProcedure
    .input(profileOf.extend({ role: z.enum(memberRoles) }))
    .mutation(async ({ ctx, input }) => {
      const [person] = await ctx.db
        .select({ userId: profiles.userId, email: users.email })
        .from(profiles)
        .innerJoin(users, eq(users.id, profiles.userId))
        .where(eq(profiles.username, input.username.toLowerCase()));
      if (!person) {
        throw new TRPCError({ code: "NOT_FOUND", message: "User not found" });
      }
      if (adminEmails.has(person.email.toLowerCase())) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "The owner already has all reviewer permissions",
        });
      }
      await ctx.db
        .update(profiles)
        .set({ role: input.role })
        .where(eq(profiles.userId, person.userId));
    }),
});
