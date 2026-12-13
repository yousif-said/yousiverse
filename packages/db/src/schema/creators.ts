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
import { media, mediaType, provider } from "./media";

/**
 * Someone who makes titles: a director, an actor, an author. A row is first written when a
 * title that names them is stored, with their name and picture only; what they made is fetched
 * the first time their own page is opened.
 */
export const creators = pgTable(
  "creators",
  {
    id: uuid().primaryKey().defaultRandom(),
    provider: provider().notNull(),
    // A TMDB person id, or an Open Library author key ("OL23919A").
    providerId: text().notNull(),
    name: text().notNull(),
    // What they are mostly known for doing, in the provider's word: "Directing", "Author".
    knownFor: text(),
    photoUrl: text(),
    // When what they made was last fetched. Null until their page is first opened.
    syncedAt: timestamp({ withTimezone: true }),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [unique().on(table.provider, table.providerId)],
);

/**
 * What a creator made, as the provider described it. These are not `media` rows: opening a
 * creator's page adds nothing to the catalog. Replaced wholesale on every refresh.
 */
export const creatorCredits = pgTable(
  "creator_credits",
  {
    id: uuid().primaryKey().defaultRandom(),
    creatorId: uuid()
      .notNull()
      .references(() => creators.id, { onDelete: "cascade" }),
    type: mediaType().notNull(),
    providerId: text().notNull(),
    title: text().notNull(),
    releaseYear: integer(),
    releaseDate: date(),
    posterUrl: text(),
    backdropUrl: text(),
    // What they did on it: "Director", "as Neo", "Author".
    roles: text().array().notNull().default([]),
  },
  (table) => [unique().on(table.creatorId, table.type, table.providerId)],
);

export const creditJobs = ["director", "writer", "producer", "creator", "cast", "author"] as const;
export type CreditJob = (typeof creditJobs)[number];

export const creditJob = pgEnum("credit_job", creditJobs);

/**
 * Who made a stored title: a movie's or show's directors, writers, producers, and leading
 * cast, a book's authors. Replaced wholesale each time the title is fetched.
 */
export const mediaCredits = pgTable(
  "media_credits",
  {
    id: uuid().primaryKey().defaultRandom(),
    mediaId: uuid()
      .notNull()
      .references(() => media.id, { onDelete: "cascade" }),
    creatorId: uuid()
      .notNull()
      .references(() => creators.id, { onDelete: "cascade" }),
    job: creditJob().notNull(),
    // For the cast: who they play.
    character: text(),
    // Where they come in the title's credits, from 0.
    position: integer().notNull(),
  },
  (table) => [unique().on(table.mediaId, table.creatorId, table.job), index().on(table.creatorId)],
);
