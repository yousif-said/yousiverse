import { date, index, integer, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { users } from "./auth";
import { media, mediaType } from "./media";

/**
 * A title the provider says is like another, kept as the provider described it: it may not be
 * in the catalog yet. Replaced wholesale each time the list is fetched.
 */
export const similarTitles = pgTable(
  "similar_titles",
  {
    id: uuid().primaryKey().defaultRandom(),
    mediaId: uuid()
      .notNull()
      .references(() => media.id, { onDelete: "cascade" }),
    // Where the provider ranked it, best match first, from 0.
    position: integer().notNull(),
    type: mediaType().notNull(),
    providerId: text().notNull(),
    title: text().notNull(),
    releaseYear: integer(),
    posterUrl: text(),
    backdropUrl: text(),
    // The provider's own genre words, as `media.genres` keeps them, so suggestions can be
    // narrowed to a genre without being in the catalog.
    genres: text().array().notNull().default([]),
  },
  (table) => [
    unique().on(table.mediaId, table.type, table.providerId),
    index().on(table.mediaId, table.position),
  ],
);

/** When a title's similar titles were last fetched. */
export const similarChecks = pgTable("similar_checks", {
  mediaId: uuid()
    .primaryKey()
    .references(() => media.id, { onDelete: "cascade" }),
  checkedAt: timestamp({ withTimezone: true }).notNull(),
});

/**
 * A title on one of Discover's shelves (trending, new, coming soon, acclaimed; of one medium,
 * and perhaps one genre), kept as the provider described it: it may not be in the catalog yet.
 * A shelf is replaced wholesale each time it is fetched, and is the same for everyone.
 */
export const discoverTitles = pgTable(
  "discover_titles",
  {
    id: uuid().primaryKey().defaultRandom(),
    // "trending:movie" or, for one genre, "acclaimed:game:shooter".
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

/** When a Discover shelf was last fetched. */
export const discoverChecks = pgTable("discover_checks", {
  shelf: text().primaryKey(),
  checkedAt: timestamp({ withTimezone: true }).notNull(),
});

/**
 * A title someone asked not to be suggested again. Kept as it was shown, because a suggestion
 * may not be in the catalog, and so the list of hidden titles can be drawn without a provider.
 */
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
