import { boolean, index, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { users } from "./auth";
import { visibility } from "./library";
import { episodes, media } from "./media";

export const reviews = pgTable(
  "reviews",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    // The title reviewed. A review of one episode names its show here and the episode below.
    mediaId: uuid()
      .notNull()
      .references(() => media.id, { onDelete: "cascade" }),
    episodeId: uuid().references(() => episodes.id, { onDelete: "cascade" }),
    body: text().notNull(),
    // Its author says it gives the story away. Its words are then kept back from anyone who
    // has not finished the title (or watched the episode) until they ask to read them.
    spoiler: boolean().notNull().default(false),
    visibility: visibility().notNull().default("public"),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp({ withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    // One review per person for a title, and one per person for each of its episodes.
    unique().on(table.userId, table.mediaId, table.episodeId).nullsNotDistinct(),
    index().on(table.mediaId, table.episodeId),
  ],
);

/**
 * A reply under a review: one level, plain words. Whoever can read the review can reply to it,
 * and its writer or the review's author can delete it.
 */
export const reviewReplies = pgTable(
  "review_replies",
  {
    id: uuid().primaryKey().defaultRandom(),
    reviewId: uuid()
      .notNull()
      .references(() => reviews.id, { onDelete: "cascade" }),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    body: text().notNull(),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
    // When the review's author was shown it among their notifications. Null until then.
    seenAt: timestamp({ withTimezone: true }),
  },
  (table) => [index().on(table.reviewId, table.createdAt), index().on(table.userId)],
);
