import { sql } from "drizzle-orm";
import { check, index, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { users } from "./auth";
import { media } from "./media";

export const titleRecommendations = pgTable(
  "title_recommendations",
  {
    id: uuid().primaryKey().defaultRandom(),
    fromId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    toId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    mediaId: uuid()
      .notNull()
      .references(() => media.id, { onDelete: "cascade" }),
    note: text(),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),

    seenAt: timestamp({ withTimezone: true }),
    dismissedAt: timestamp({ withTimezone: true }),
  },
  (table) => [
    unique().on(table.fromId, table.toId, table.mediaId),
    index().on(table.toId, table.createdAt),
    index().on(table.mediaId),
    check("title_recommendations_not_self", sql`${table.fromId} <> ${table.toId}`),
  ],
);
