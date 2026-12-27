import { sql } from "drizzle-orm";
import { boolean, check, index, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { users } from "./auth";
import { clubReplies, clubThreads } from "./clubs";
import { reviewReplies, reviews } from "./reviews";

export const reactions = pgTable(
  "reactions",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    reviewId: uuid().references(() => reviews.id, { onDelete: "cascade" }),
    reviewReplyId: uuid().references(() => reviewReplies.id, { onDelete: "cascade" }),
    clubThreadId: uuid().references(() => clubThreads.id, { onDelete: "cascade" }),
    clubReplyId: uuid().references(() => clubReplies.id, { onDelete: "cascade" }),
    // Whoever wrote the thing, so their news is found without reading every reaction.
    recipientId: text().references(() => users.id, { onDelete: "cascade" }),
    liked: boolean().notNull(),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
    // When the writer saw this in their notifications; null while it is news to them.
    seenAt: timestamp({ withTimezone: true }),
  },
  (table) => [
    unique().on(table.reviewId, table.userId),
    unique().on(table.reviewReplyId, table.userId),
    unique().on(table.clubThreadId, table.userId),
    unique().on(table.clubReplyId, table.userId),
    index().on(table.userId),
    index("reactions_unseen_likes_idx")
      .on(table.recipientId)
      .where(sql`${table.liked} and ${table.seenAt} is null`),
    index().on(table.recipientId, table.createdAt),
    check(
      "reactions_one_subject",
      sql`num_nonnulls(${table.reviewId}, ${table.reviewReplyId}, ${table.clubThreadId}, ${table.clubReplyId}) = 1`,
    ),
  ],
);
