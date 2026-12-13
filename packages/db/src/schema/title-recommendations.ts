import { sql } from "drizzle-orm";
import { check, index, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { users } from "./auth";
import { media } from "./media";

/**
 * One person telling a friend "you should try this", with a few words if they like. Once per
 * friend and title. The friend can add it to their want list, or dismiss it, which only hides it.
 */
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
    // When the friend was shown it among their notifications. Null until then.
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
