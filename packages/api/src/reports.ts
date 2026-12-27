import { TRPCError } from "@trpc/server";
import type { Database } from "@yousiverse/db";
import {
  clubInvites,
  clubReplies,
  clubs,
  clubThreads,
  lists,
  media,
  profiles,
  type ReportOutcome,
  reportOutcomes,
  reports,
  reviewReplies,
  reviews,
  titleRecommendations,
  users,
} from "@yousiverse/db/schema";
import { and, desc, eq, inArray, isNotNull, isNull, ne, or, type SQL, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import { adminEmails } from "./env";
import { listedName, shownPicture } from "./people";
import { forgetUpload, setClubPicture, setPicture } from "./pictures";
import { requireVisibleClub } from "./routers/clubs";
import { requireProfileOwner } from "./routers/profiles";
import { notBlocked, notSuspended, visibleToOthers } from "./visibility";

const MAX_OPEN_SHOWN = 500;
const MAX_SETTLED_SHOWN = 100;
const EARLIER_SHOWN = 5;

const username = z.string().max(100);
const reason = z.string().trim().min(1).max(1000);

export const reportInput = z.discriminatedUnion("subject", [
  z.object({ subject: z.literal("person"), username, reason }),
  z.object({ subject: z.literal("picture"), username, reason }),
  z.object({ subject: z.literal("review"), reviewId: z.uuid(), reason }),
  z.object({ subject: z.literal("reply"), replyId: z.uuid(), reason }),
  z.object({ subject: z.literal("club"), clubId: z.uuid(), reason }),
  z.object({ subject: z.literal("club_picture"), clubId: z.uuid(), reason }),
  z.object({ subject: z.literal("discussion"), threadId: z.uuid(), reason }),
  z.object({ subject: z.literal("post"), postId: z.uuid(), reason }),
  z.object({ subject: z.literal("list"), listId: z.uuid(), reason }),
  z.object({ subject: z.literal("note"), recommendationId: z.uuid(), reason }),
]);
type ReportInput = z.infer<typeof reportInput>;

type Report = typeof reports.$inferSelect;
type Reported = Omit<typeof reports.$inferInsert, "reporterId" | "reason">;

const notFound = () => new TRPCError({ code: "NOT_FOUND" });
const nameAndMore = (name: string, more: string | null) => (more ? `${name}\n\n${more}` : name);

/** What is being reported, as it stands now. Refuses anything the reporter wrote or may not read. */
async function requireReported(
  db: Database,
  input: ReportInput,
  reporterId: string,
): Promise<Reported> {
  const { subject } = input;
  switch (subject) {
    case "person": {
      const [person] = await db
        .select({ userId: profiles.userId })
        .from(profiles)
        .where(eq(profiles.username, input.username.toLowerCase()));
      if (!person) throw notFound();
      if (person.userId === reporterId) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "You can't report your own account" });
      }
      return { subject, aboutUserId: person.userId };
    }
    case "picture": {
      const aboutUserId = await requireProfileOwner(db, input.username, reporterId);
      const [about] = await db
        .select({ picture: shownPicture })
        .from(profiles)
        .where(eq(profiles.userId, aboutUserId));
      if (aboutUserId === reporterId || !about?.picture) throw notFound();
      return { subject, aboutUserId, quoted: about.picture };
    }
    case "review": {
      const [review] = await db
        .select({ id: reviews.id, userId: reviews.userId, body: reviews.body })
        .from(reviews)
        .where(
          and(
            eq(reviews.id, input.reviewId),
            ne(reviews.userId, reporterId),
            visibleToOthers(reporterId, reviews.userId, reviews.visibility),
          ),
        );
      if (!review) throw notFound();
      return { subject, aboutUserId: review.userId, reviewId: review.id, quoted: review.body };
    }
    case "reply": {
      const [reply] = await db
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
      if (!reply) throw notFound();
      return {
        subject,
        aboutUserId: reply.userId,
        reviewId: reply.reviewId,
        replyId: reply.id,
        quoted: reply.body,
      };
    }
    case "club":
    case "club_picture": {
      const { club } = await requireVisibleClub(db, input.clubId, reporterId);
      const quoted =
        subject === "club" ? nameAndMore(club.name, club.description) : club.pictureUrl;
      if (club.ownerId === reporterId || !quoted) throw notFound();
      return { subject, aboutUserId: club.ownerId, clubId: club.id, quoted };
    }
    case "discussion": {
      const [thread] = await db
        .select()
        .from(clubThreads)
        .where(and(eq(clubThreads.id, input.threadId), notSuspended(clubThreads.authorId)));
      if (!thread || thread.authorId === reporterId) throw notFound();
      await requireVisibleClub(db, thread.clubId, reporterId);
      return {
        subject,
        aboutUserId: thread.authorId,
        clubId: thread.clubId,
        threadId: thread.id,
        quoted: nameAndMore(thread.title, thread.body),
      };
    }
    case "post": {
      const [post] = await db
        .select({
          id: clubReplies.id,
          authorId: clubReplies.authorId,
          body: clubReplies.body,
          threadId: clubReplies.threadId,
          clubId: clubThreads.clubId,
        })
        .from(clubReplies)
        .innerJoin(clubThreads, eq(clubThreads.id, clubReplies.threadId))
        .where(and(eq(clubReplies.id, input.postId), notSuspended(clubReplies.authorId)));
      if (!post || post.authorId === reporterId) throw notFound();
      await requireVisibleClub(db, post.clubId, reporterId);
      return {
        subject,
        aboutUserId: post.authorId,
        clubId: post.clubId,
        threadId: post.threadId,
        postId: post.id,
        quoted: post.body,
      };
    }
    case "list": {
      const [list] = await db
        .select()
        .from(lists)
        .where(
          and(
            eq(lists.id, input.listId),
            ne(lists.userId, reporterId),
            visibleToOthers(reporterId, lists.userId, lists.visibility),
          ),
        );
      if (!list) throw notFound();
      return {
        subject,
        aboutUserId: list.userId,
        listId: list.id,
        quoted: nameAndMore(list.name, list.description),
      };
    }
    case "note": {
      const [sent] = await db
        .select()
        .from(titleRecommendations)
        .where(
          and(
            eq(titleRecommendations.id, input.recommendationId),
            eq(titleRecommendations.toId, reporterId),
            isNotNull(titleRecommendations.note),
            notBlocked(reporterId, titleRecommendations.fromId),
          ),
        );
      if (!sent) throw notFound();
      return {
        subject,
        aboutUserId: sent.fromId,
        recommendationId: sent.id,
        quoted: sent.note,
      };
    }
  }
}

const REFERENCE = {
  person: "aboutUserId",
  picture: "aboutUserId",
  review: "reviewId",
  reply: "replyId",
  club: "clubId",
  club_picture: "clubId",
  discussion: "threadId",
  post: "postId",
  list: "listId",
  note: "recommendationId",
} as const satisfies Record<Report["subject"], keyof Report>;

const isPicture = (subject: Report["subject"]) =>
  subject === "picture" || subject === "club_picture";

type Thing = Pick<Reported, "subject" | "quoted"> & Partial<Reported>;

/** Every report of one thing shares this. A picture changed since is a different thing. */
function thingKey(report: Thing): string {
  const id = report[REFERENCE[report.subject]] ?? "gone";
  return `${report.subject}:${id}:${isPicture(report.subject) ? report.quoted : ""}`;
}

function openReportsOf(report: Thing): SQL | undefined {
  const reference = REFERENCE[report.subject];
  const id = report[reference];
  return and(
    eq(reports.subject, report.subject),
    id ? eq(reports[reference], id) : isNull(reports[reference]),
    isPicture(report.subject) && report.quoted ? eq(reports.quoted, report.quoted) : undefined,
    isNull(reports.resolvedAt),
  );
}

export async function addReport(
  db: Database,
  input: ReportInput,
  reporterId: string,
): Promise<void> {
  const reported = await requireReported(db, input, reporterId);
  const already = await db.$count(
    reports,
    and(openReportsOf(reported), eq(reports.reporterId, reporterId)),
  );
  if (already > 0) return;
  await db.insert(reports).values({ ...reported, reporterId, reason: input.reason });
}

const asItIsNow = sql<string | null>`case ${reports.subject}
  when 'picture' then ${shownPicture}
  when 'review' then ${reviews.body}
  when 'reply' then ${reviewReplies.body}
  when 'club' then concat_ws(E'\\n\\n', ${clubs.name}, ${clubs.description})
  when 'club_picture' then ${clubs.pictureUrl}
  when 'discussion' then concat_ws(E'\\n\\n', ${clubThreads.title}, ${clubThreads.body})
  when 'post' then ${clubReplies.body}
  when 'list' then concat_ws(E'\\n\\n', ${lists.name}, ${lists.description})
  when 'note' then ${titleRecommendations.note}
end`;

const isGone = sql<boolean>`case ${reports.subject}
  when 'person' then ${profiles.userId} is null
  when 'picture' then ${reports.quoted} is distinct from ${shownPicture}
  when 'review' then ${reviews.id} is null
  when 'reply' then ${reviewReplies.id} is null
  when 'club' then ${clubs.id} is null
  when 'club_picture' then ${reports.quoted} is distinct from ${clubs.pictureUrl}
  when 'discussion' then ${clubThreads.id} is null
  when 'post' then ${clubReplies.id} is null
  when 'list' then ${lists.id} is null
  when 'note' then ${titleRecommendations.id} is null
end`;

async function earlierAbout(db: Database, userIds: string[]) {
  const found =
    userIds.length === 0
      ? []
      : await db
          .selectDistinct({
            userId: reports.aboutUserId,
            subject: reports.subject,
            outcome: reports.outcome,
            resolvedAt: reports.resolvedAt,
          })
          .from(reports)
          .where(and(inArray(reports.aboutUserId, userIds), isNotNull(reports.resolvedAt)))
          .orderBy(desc(reports.resolvedAt));
  return (userId: string | null) => {
    const all = found.filter((each) => each.userId === userId);
    return {
      total: all.length,
      latest: all.slice(0, EARLIER_SHOWN).map(({ userId: _userId, ...each }) => each),
    };
  };
}

function grouped<Row>(rows: Row[], keyOf: (row: Row) => string): Row[][] {
  const groups = new Map<string, Row[]>();
  for (const row of rows) {
    const key = keyOf(row);
    const group = groups.get(key);
    if (group) group.push(row);
    else groups.set(key, [row]);
  }
  return [...groups.values()];
}

type Settler = { id: string; isOwner: boolean };

const isTheOwner = (email: string | null) => email !== null && adminEmails.has(email.toLowerCase());

/** What was reported, one entry for each thing however many people reported it. */
export async function findReported(db: Database, view: "open" | "resolved", settler: Settler) {
  const reporter = alias(profiles, "reporter");
  const settledBy = alias(profiles, "settled_by");
  const rows = await db
    .select({
      report: reports,
      now: asItIsNow,
      gone: isGone,
      about: {
        username: profiles.username,
        name: listedName,
        picture: shownPicture,
        role: profiles.role,
        suspendedAt: profiles.suspendedAt,
      },
      aboutEmail: users.email,
      reporter: reporter.username,
      settledBy: settledBy.username,
      club: { id: clubs.id, name: clubs.name, access: clubs.access },
      listVisibility: lists.visibility,
      title: { type: media.type, providerId: media.providerId, title: media.title },
    })
    .from(reports)
    .leftJoin(users, eq(users.id, reports.aboutUserId))
    .leftJoin(profiles, eq(profiles.userId, reports.aboutUserId))
    .leftJoin(reporter, eq(reporter.userId, reports.reporterId))
    .leftJoin(settledBy, eq(settledBy.userId, reports.resolvedBy))
    .leftJoin(reviews, eq(reviews.id, reports.reviewId))
    .leftJoin(reviewReplies, eq(reviewReplies.id, reports.replyId))
    .leftJoin(clubs, eq(clubs.id, reports.clubId))
    .leftJoin(clubThreads, eq(clubThreads.id, reports.threadId))
    .leftJoin(clubReplies, eq(clubReplies.id, reports.postId))
    .leftJoin(lists, eq(lists.id, reports.listId))
    .leftJoin(titleRecommendations, eq(titleRecommendations.id, reports.recommendationId))
    .leftJoin(
      media,
      eq(media.id, sql`coalesce(${reviews.mediaId}, ${titleRecommendations.mediaId})`),
    )
    .where(view === "open" ? isNull(reports.resolvedAt) : isNotNull(reports.resolvedAt))
    .orderBy(desc(view === "open" ? reports.createdAt : reports.resolvedAt), desc(reports.id))
    .limit(view === "open" ? MAX_OPEN_SHOWN : MAX_SETTLED_SHOWN);

  const settledAt = (row: (typeof rows)[number]) => row.report.resolvedAt?.toISOString() ?? "";
  const things = grouped(rows, (row) => `${thingKey(row.report)}:${settledAt(row)}`);
  const earlier = await earlierAbout(
    db,
    view === "open" ? rows.flatMap((row) => row.report.aboutUserId ?? []) : [],
  );

  return things.flatMap((group) => {
    const [first] = group;
    if (!first) return [];
    const { report, about } = first;
    const aboutSettler = report.aboutUserId === settler.id;
    return {
      id: report.id,
      subject: report.subject,
      quoted: report.quoted,
      changed: !first.gone && first.now !== null && first.now !== report.quoted,
      gone: first.gone,
      about: about && {
        username: about.username,
        name: about.name,
        picture: about.picture,
        suspended: about.suspendedAt !== null,
      },
      where: {
        title: first.title,
        club: first.club,
        threadId: report.threadId,
        // A reviewer sees what was reported here, never the rest of a private place.
        listId: first.listVisibility === "public" ? report.listId : null,
      },
      reports: group.map((row) => ({
        id: row.report.id,
        by: row.reporter,
        reason: row.report.reason,
        createdAt: row.report.createdAt,
      })),
      earlier: earlier(report.aboutUserId),
      canSettle: !aboutSettler || settler.isOwner,
      canSuspend:
        about !== null &&
        !aboutSettler &&
        about.suspendedAt === null &&
        !isTheOwner(first.aboutEmail) &&
        (about.role === "member" || settler.isOwner),
      outcome: report.outcome,
      resolvedAt: report.resolvedAt,
      resolvedBy: first.settledBy,
    };
  });
}

async function removeReported(db: Database, report: Report): Promise<void> {
  const { subject, aboutUserId, clubId } = report;
  switch (subject) {
    case "person":
      throw new TRPCError({ code: "BAD_REQUEST", message: "Suspend a user instead" });
    case "picture": {
      if (!aboutUserId) return;
      const [about] = await db
        .select({ picture: shownPicture })
        .from(profiles)
        .where(eq(profiles.userId, aboutUserId));
      if (about && about.picture === report.quoted) {
        await setPicture(db, aboutUserId, { kind: "initials" });
      }
      return;
    }
    case "club_picture": {
      if (!clubId) return;
      const [club] = await db
        .select({ pictureUrl: clubs.pictureUrl })
        .from(clubs)
        .where(eq(clubs.id, clubId));
      if (club && club.pictureUrl === report.quoted) {
        await setClubPicture(db, clubId, { kind: "none" });
      }
      return;
    }
    case "review":
      if (report.reviewId) await db.delete(reviews).where(eq(reviews.id, report.reviewId));
      return;
    case "reply":
      if (report.replyId) {
        await db.delete(reviewReplies).where(eq(reviewReplies.id, report.replyId));
      }
      return;
    case "club": {
      if (!clubId) return;
      const [removed] = await db
        .delete(clubs)
        .where(eq(clubs.id, clubId))
        .returning({ pictureUrl: clubs.pictureUrl });
      await forgetUpload(removed?.pictureUrl);
      return;
    }
    case "discussion":
      if (report.threadId) await db.delete(clubThreads).where(eq(clubThreads.id, report.threadId));
      return;
    case "post":
      if (report.postId) await db.delete(clubReplies).where(eq(clubReplies.id, report.postId));
      return;
    case "list":
      if (report.listId) await db.delete(lists).where(eq(lists.id, report.listId));
      return;
    case "note":
      if (report.recommendationId) {
        await db
          .update(titleRecommendations)
          .set({ note: null })
          .where(eq(titleRecommendations.id, report.recommendationId));
      }
      return;
  }
}

/** Hides everything a person made from everyone else and closes every open report about them. */
export async function suspend(db: Database, userId: string, settler: Settler): Promise<void> {
  const [person] = await db
    .select({ email: users.email, role: profiles.role })
    .from(profiles)
    .innerJoin(users, eq(users.id, profiles.userId))
    .where(eq(profiles.userId, userId));
  if (!person) throw notFound();
  if (userId === settler.id || isTheOwner(person.email)) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "This account can't be suspended" });
  }
  if (person.role === "reviewer" && !settler.isOwner) {
    throw new TRPCError({ code: "FORBIDDEN", message: "Only the owner can suspend a reviewer" });
  }
  const now = new Date();
  await db.transaction(async (tx) => {
    await tx.update(profiles).set({ suspendedAt: now }).where(eq(profiles.userId, userId));
    await tx.delete(clubInvites).where(eq(clubInvites.invitedBy, userId));
    await tx
      .update(reports)
      .set({ resolvedAt: now, resolvedBy: settler.id, outcome: "suspended" })
      .where(and(eq(reports.aboutUserId, userId), isNull(reports.resolvedAt)));
  });
}

export const settleInput = z.object({ id: z.uuid(), outcome: z.enum(reportOutcomes) });

/** Settles a report, and with it every other open report of the same thing. */
export async function settleReport(
  db: Database,
  { id, outcome }: { id: string; outcome: ReportOutcome },
  settler: Settler,
): Promise<void> {
  const [report] = await db.select().from(reports).where(eq(reports.id, id));
  if (!report) throw notFound();
  if (report.resolvedAt) return;
  if (report.aboutUserId === settler.id && !settler.isOwner) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Another reviewer has to settle a report about you",
    });
  }
  if (outcome === "suspended") {
    if (!report.aboutUserId) throw notFound();
    return suspend(db, report.aboutUserId, settler);
  }
  if (outcome === "removed") await removeReported(db, report);
  await db
    .update(reports)
    .set({ resolvedAt: new Date(), resolvedBy: settler.id, outcome })
    .where(openReportsOf(report));
}
