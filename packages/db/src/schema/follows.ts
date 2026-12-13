import { sql } from "drizzle-orm";
import { check, index, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { users } from "./auth";

export const follows = pgTable(
  "follows",
  {
    id: uuid().primaryKey().defaultRandom(),
    followerId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    followedId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),

    seenAt: timestamp({ withTimezone: true }),
  },
  (table) => [
    unique().on(table.followerId, table.followedId),

    index().on(table.followedId),
    check("follows_not_self", sql`${table.followerId} <> ${table.followedId}`),
  ],
);
