import { sql } from "drizzle-orm";
import { check, index, pgEnum, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { users } from "./auth";

/**
 * One person shutting another out. While a block stands neither follows the other, and
 * neither is shown the other's profile, reviews, lists, or posts. The blocked person is not told.
 */
export const blocks = pgTable(
  "blocks",
  {
    id: uuid().primaryKey().defaultRandom(),
    blockerId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    blockedId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    unique().on(table.blockerId, table.blockedId),
    // Whether two people are blocked is asked from either side.
    index().on(table.blockedId),
    check("blocks_not_self", sql`${table.blockerId} <> ${table.blockedId}`),
  ],
);

/** What a report can be about: a person, one review, a reply under a review, or a person's picture. */
export const reportSubjects = ["person", "review", "picture", "reply"] as const;
export type ReportSubject = (typeof reportSubjects)[number];

export const reportSubject = pgEnum("report_subject", reportSubjects);

/**
 * Something a person asked the reviewers to look at: another person, or a review. It stays
 * after its subject or its reporter is deleted, so what was decided can still be read.
 */
export const reports = pgTable(
  "reports",
  {
    id: uuid().primaryKey().defaultRandom(),
    reporterId: text().references(() => users.id, { onDelete: "set null" }),
    subject: reportSubject().notNull(),
    // The person reported, or the author of the review or reply reported.
    aboutUserId: text().references(() => users.id, { onDelete: "set null" }),
    // The review reported, or the review a reported reply is under. Not a foreign key: a
    // report outlives the review it was about.
    reviewId: uuid(),
    // The reply reported. Not a foreign key either.
    replyId: uuid(),
    // The review's words when it was reported, in case it is edited or deleted afterwards. For
    // a picture, the picture as it was then (what `shownPicture` gave).
    quoted: text(),
    reason: text().notNull(),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
    resolvedAt: timestamp({ withTimezone: true }),
    resolvedBy: text().references(() => users.id, { onDelete: "set null" }),
  },
  (table) => [index().on(table.resolvedAt, table.createdAt)],
);
