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
    mediaId: uuid()
      .notNull()
      .references(() => media.id, { onDelete: "cascade" }),
    episodeId: uuid().references(() => episodes.id, { onDelete: "cascade" }),
    body: text().notNull(),
    spoiler: boolean().notNull().default(false),
    visibility: visibility().notNull().default("public"),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp({ withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    unique().on(table.userId, table.mediaId, table.episodeId).nullsNotDistinct(),
    index().on(table.mediaId, table.episodeId),
    index().on(table.episodeId),
    index().on(table.userId, table.createdAt),
  ],
);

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
    seenAt: timestamp({ withTimezone: true }),
  },
  (table) => [index().on(table.reviewId, table.createdAt), index().on(table.userId)],
);
