import { sql } from "drizzle-orm";
import {
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

export const mediaTypes = ["movie", "tv", "game", "book"] as const;
export type MediaType = (typeof mediaTypes)[number];

export const mediaType = pgEnum("media_type", mediaTypes);

export const providers = ["tmdb", "igdb", "open_library"] as const;
export type Provider = (typeof providers)[number];

export const provider = pgEnum("provider", providers);

export const media = pgTable(
  "media",
  {
    id: uuid().primaryKey().defaultRandom(),
    type: mediaType().notNull(),
    title: text().notNull(),
    overview: text(),
    releaseDate: date(),
    releaseYear: integer(),
    posterUrl: text(),
    backdropUrl: text(),
    artHue: integer(),
    artSaturation: integer(),
    posterAspect: integer(),
    genres: text().array().notNull().default([]),
    provider: provider(),
    providerId: text(),
    watchmodeId: integer(),
    syncedAt: timestamp({ withTimezone: true }),
    creditedAt: timestamp({ withTimezone: true }),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    unique().on(table.provider, table.type, table.providerId),
    index().on(table.releaseDate),
    index().on(table.createdAt),
    index().on(table.provider, table.syncedAt),
    index("media_title_trgm_idx").using("gin", sql`${table.title} gin_trgm_ops`),
  ],
);

export const movies = pgTable("movies", {
  mediaId: uuid()
    .primaryKey()
    .references(() => media.id, { onDelete: "cascade" }),
  tagline: text(),
  runtimeMinutes: integer(),
});

export const games = pgTable("games", {
  mediaId: uuid()
    .primaryKey()
    .references(() => media.id, { onDelete: "cascade" }),
  platforms: text().array().notNull().default([]),
  developers: text().array().notNull().default([]),
  publishers: text().array().notNull().default([]),
  steamAppId: text(),
});

export const books = pgTable("books", {
  mediaId: uuid()
    .primaryKey()
    .references(() => media.id, { onDelete: "cascade" }),
  authors: text().array().notNull().default([]),
  pageCount: integer(),
  coverSource: text(),
});

export const tvShows = pgTable("tv_shows", {
  mediaId: uuid()
    .primaryKey()
    .references(() => media.id, { onDelete: "cascade" }),
  tagline: text(),
  status: text(),
});

export const seasons = pgTable(
  "seasons",
  {
    id: uuid().primaryKey().defaultRandom(),
    mediaId: uuid()
      .notNull()
      .references(() => media.id, { onDelete: "cascade" }),
    seasonNumber: integer().notNull(),
    name: text().notNull(),
    overview: text(),
    airDate: date(),
    posterUrl: text(),
  },
  (table) => [unique().on(table.mediaId, table.seasonNumber)],
);

export const episodes = pgTable(
  "episodes",
  {
    id: uuid().primaryKey().defaultRandom(),
    seasonId: uuid()
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    episodeNumber: integer().notNull(),
    name: text().notNull(),
    overview: text(),
    airDate: date(),
    runtimeMinutes: integer(),
    stillUrl: text(),
  },
  (table) => [unique().on(table.seasonId, table.episodeNumber), index().on(table.airDate)],
);
