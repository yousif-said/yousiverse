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

export const creators = pgTable(
  "creators",
  {
    id: uuid().primaryKey().defaultRandom(),
    provider: provider().notNull(),
    providerId: text().notNull(),
    name: text().notNull(),
    knownFor: text(),
    photoUrl: text(),
    syncedAt: timestamp({ withTimezone: true }),
    featuredAt: timestamp({ withTimezone: true }),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [unique().on(table.provider, table.providerId), index().on(table.featuredAt)],
);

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
    roles: text().array().notNull().default([]),
  },
  (table) => [unique().on(table.creatorId, table.type, table.providerId)],
);

export const creditJobs = ["director", "writer", "producer", "creator", "cast", "author"] as const;
export type CreditJob = (typeof creditJobs)[number];

export const creditJob = pgEnum("credit_job", creditJobs);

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
    character: text(),
    position: integer().notNull(),
  },
  (table) => [unique().on(table.mediaId, table.creatorId, table.job), index().on(table.creatorId)],
);
