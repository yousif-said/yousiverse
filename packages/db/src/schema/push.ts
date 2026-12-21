import { index, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { users } from "./auth";

export const pushTokens = pgTable(
  "push_tokens",
  {
    token: text().primaryKey(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    platform: text().notNull(),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index().on(table.userId)],
);
