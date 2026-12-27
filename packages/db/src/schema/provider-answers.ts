import {
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

// What a provider answered to a search, kept so the same words are not asked twice.
export const providerAnswers = pgTable(
  "provider_answers",
  {
    key: text().primaryKey(),
    answer: jsonb().notNull(),
    fetchedAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index().on(table.fetchedAt)],
);

export const providerUses = pgTable(
  "provider_uses",
  {
    provider: text().notNull(),
    day: date().notNull(),
    uses: integer().notNull().default(0),
  },
  (table) => [primaryKey({ columns: [table.provider, table.day] })],
);
