import { index, pgEnum, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { users } from "./auth";
import { episodes, media } from "./media";

export const libraryStatuses = ["want", "in_progress", "finished", "dropped"] as const;
export type LibraryStatus = (typeof libraryStatuses)[number];

export const libraryStatus = pgEnum("library_status", libraryStatuses);

export const visibilities = ["public", "friends", "private"] as const;
export type Visibility = (typeof visibilities)[number];

export const visibility = pgEnum("visibility", visibilities);

export const libraryEntries = pgTable(
  "library_entries",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    mediaId: uuid()
      .notNull()
      .references(() => media.id, { onDelete: "cascade" }),
    status: libraryStatus().notNull(),
    visibility: visibility().notNull().default("public"),

    finishedAt: timestamp({ withTimezone: true }),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp({ withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    unique().on(table.userId, table.mediaId),
    index().on(table.mediaId),
    index().on(table.userId, table.updatedAt),
  ],
);

export const episodeWatches = pgTable(
  "episode_watches",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    episodeId: uuid()
      .notNull()
      .references(() => episodes.id, { onDelete: "cascade" }),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [unique().on(table.userId, table.episodeId), index().on(table.episodeId)],
);
