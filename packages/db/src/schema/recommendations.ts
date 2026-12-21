import { date, index, integer, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { users } from "./auth";
import { media, mediaType } from "./media";

export const similarTitles = pgTable(
  "similar_titles",
  {
    id: uuid().primaryKey().defaultRandom(),
    mediaId: uuid()
      .notNull()
      .references(() => media.id, { onDelete: "cascade" }),
    position: integer().notNull(),
    type: mediaType().notNull(),
    providerId: text().notNull(),
    title: text().notNull(),
    releaseDate: date(),
    releaseYear: integer(),
    posterUrl: text(),
    backdropUrl: text(),
    genres: text().array().notNull().default([]),
  },
  (table) => [
    unique().on(table.mediaId, table.type, table.providerId),
    index().on(table.mediaId, table.position),
  ],
);

export const similarChecks = pgTable("similar_checks", {
  mediaId: uuid()
    .primaryKey()
    .references(() => media.id, { onDelete: "cascade" }),
  checkedAt: timestamp({ withTimezone: true }).notNull(),
});

export const discoverTitles = pgTable(
  "discover_titles",
  {
    id: uuid().primaryKey().defaultRandom(),
    shelf: text().notNull(),
    position: integer().notNull(),
    type: mediaType().notNull(),
    providerId: text().notNull(),
    title: text().notNull(),
    releaseYear: integer(),
    releaseDate: date(),
    posterUrl: text(),
    backdropUrl: text(),
    genres: text().array().notNull().default([]),
  },
  (table) => [
    unique().on(table.shelf, table.type, table.providerId),
    index().on(table.shelf, table.position),
  ],
);

export const discoverChecks = pgTable("discover_checks", {
  shelf: text().primaryKey(),
  checkedAt: timestamp({ withTimezone: true }).notNull(),
});

export const hiddenSuggestions = pgTable(
  "hidden_suggestions",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: mediaType().notNull(),
    providerId: text().notNull(),
    title: text().notNull(),
    releaseYear: integer(),
    posterUrl: text(),
    backdropUrl: text(),
    hiddenAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [unique().on(table.userId, table.type, table.providerId)],
);

export const hiddenRecommendationSeeds = pgTable(
  "hidden_recommendation_seeds",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    mediaId: uuid()
      .notNull()
      .references(() => media.id, { onDelete: "cascade" }),
    hiddenAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [unique().on(table.userId, table.mediaId)],
);
