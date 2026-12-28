import { TRPCError } from "@trpc/server";
import type { Session } from "@yousiverse/auth";
import type { Database } from "@yousiverse/db";
import {
  blocks,
  clubInvites,
  follows,
  memberRoles,
  profiles,
  reports,
  users,
} from "@yousiverse/db/schema";
import { and, desc, eq, isNotNull, isNull, or } from "drizzle-orm";
import { z } from "zod";
import { adminEmails } from "../env";
import { listedName, shownPicture } from "../people";
import {
  addReport,
  findReported,
  reportInput,
  settleInput,
  settleReport,
  suspend,
} from "../reports";
import { adminProcedure, isOwner, ownerProcedure, protectedProcedure, router } from "../trpc";
import { profileOf } from "./profiles";

const MAX_OPEN_REPORTS_PER_PERSON = 20;

const settlerOf = (session: Session) => ({ id: session.user.id, isOwner: isOwner(session) });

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
      await tx
        .delete(clubInvites)
        .where(
          or(
            and(eq(clubInvites.invitedBy, viewerId), eq(clubInvites.userId, otherId)),
            and(eq(clubInvites.invitedBy, otherId), eq(clubInvites.userId, viewerId)),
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
      .select({ username: profiles.username, name: listedName, picture: shownPicture })
      .from(blocks)
      .innerJoin(profiles, eq(profiles.userId, blocks.blockedId))
      .where(eq(blocks.blockerId, ctx.session.user.id))
      .orderBy(desc(blocks.createdAt)),
  ),

  report: protectedProcedure.input(reportInput).mutation(async ({ ctx, input }) => {
    const reporterId = ctx.session.user.id;
    const open = await ctx.db.$count(
      reports,
      and(eq(reports.reporterId, reporterId), isNull(reports.resolvedAt)),
    );
    if (open >= MAX_OPEN_REPORTS_PER_PERSON) {
      throw new TRPCError({
        code: "TOO_MANY_REQUESTS",
        message: "You have too many open reports. Try again once some are reviewed.",
      });
    }
    await addReport(ctx.db, input, reporterId);
  }),

  reports: adminProcedure
    .input(z.object({ view: z.enum(["open", "resolved"]) }))
    .query(({ ctx, input }) => findReported(ctx.db, input.view, settlerOf(ctx.session))),

  resolve: adminProcedure
    .input(settleInput)
    .mutation(({ ctx, input }) => settleReport(ctx.db, input, settlerOf(ctx.session))),

  suspended: adminProcedure.query(({ ctx }) =>
    ctx.db
      .select({
        username: profiles.username,
        name: listedName,
        picture: shownPicture,
        suspendedAt: profiles.suspendedAt,
      })
      .from(profiles)
      .where(isNotNull(profiles.suspendedAt))
      .orderBy(desc(profiles.suspendedAt)),
  ),

  suspend: adminProcedure
    .input(profileOf)
    .mutation(async ({ ctx, input }) =>
      suspend(ctx.db, await findPerson(ctx.db, input.username), settlerOf(ctx.session)),
    ),

  lift: adminProcedure.input(profileOf).mutation(async ({ ctx, input }) => {
    const userId = await findPerson(ctx.db, input.username);
    await ctx.db.update(profiles).set({ suspendedAt: null }).where(eq(profiles.userId, userId));
  }),

  openReports: adminProcedure.query(({ ctx }) =>
    ctx.db.$count(reports, isNull(reports.resolvedAt)),
  ),

  reviewers: ownerProcedure.query(({ ctx }) =>
    ctx.db
      .select({ username: profiles.username, name: listedName, picture: shownPicture })
      .from(profiles)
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
