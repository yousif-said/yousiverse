import { sql } from "drizzle-orm";
import { check, index, integer, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { users } from "./auth";
import { episodes, media, seasons } from "./media";

export const MAX_RATING = 40;

export const ratings = pgTable(
  "ratings",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    mediaId: uuid()
      .notNull()
      .references(() => media.id, { onDelete: "cascade" }),
    episodeId: uuid().references(() => episodes.id, { onDelete: "cascade" }),
    value: integer().notNull(),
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
    check("ratings_value_range", sql`${table.value} between 0 and ${sql.raw(String(MAX_RATING))}`),
  ],
);

export const seasonRatings = pgTable(
  "season_ratings",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    seasonId: uuid()
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    value: integer().notNull(),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp({ withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    unique().on(table.userId, table.seasonId),
    index().on(table.seasonId),
    check(
      "season_ratings_value_range",
      sql`${table.value} between 0 and ${sql.raw(String(MAX_RATING))}`,
    ),
  ],
);

/** A person's order for a show's seasons, favorite first. Only the seasons they placed have a row. */
export const seasonRanks = pgTable(
  "season_ranks",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    seasonId: uuid()
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    position: integer().notNull(),
  },
  (table) => [unique().on(table.userId, table.seasonId), index().on(table.seasonId)],
);
