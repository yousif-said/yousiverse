import { sql } from "drizzle-orm";
import { check, index, pgEnum, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { users } from "./auth";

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
    index().on(table.blockedId),
    check("blocks_not_self", sql`${table.blockerId} <> ${table.blockedId}`),
  ],
);

export const reportSubjects = [
  "person",
  "review",
  "picture",
  "reply",
  "club_picture",
  "club",
  "discussion",
  "post",
  "list",
  "note",
] as const;
export type ReportSubject = (typeof reportSubjects)[number];

export const reportSubject = pgEnum("report_subject", reportSubjects);

export const reportOutcomes = ["kept", "removed", "suspended"] as const;
export type ReportOutcome = (typeof reportOutcomes)[number];

export const reportOutcome = pgEnum("report_outcome", reportOutcomes);

export const reports = pgTable(
  "reports",
  {
    id: uuid().primaryKey().defaultRandom(),
    reporterId: text().references(() => users.id, { onDelete: "set null" }),
    subject: reportSubject().notNull(),
    aboutUserId: text().references(() => users.id, { onDelete: "set null" }),
    reviewId: uuid(),
    replyId: uuid(),
    clubId: uuid(),
    threadId: uuid(),
    postId: uuid(),
    listId: uuid(),
    recommendationId: uuid(),
    quoted: text(),
    reason: text().notNull(),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
    resolvedAt: timestamp({ withTimezone: true }),
    resolvedBy: text().references(() => users.id, { onDelete: "set null" }),
    outcome: reportOutcome(),
  },
  (table) => [
    index().on(table.resolvedAt, table.createdAt),
    index().on(table.reporterId, table.resolvedAt),
    index().on(table.aboutUserId),
  ],
);
