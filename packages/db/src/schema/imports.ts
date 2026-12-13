import { sql } from "drizzle-orm";
import {
  check,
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
import { users } from "./auth";
import { libraryStatus, visibility } from "./library";
import { media, mediaType } from "./media";
import { MAX_RATING } from "./ratings";

export const importSources = [
  "letterboxd",
  "imdb",
  "goodreads",
  "storygraph",
  "steam",
  "trakt",
] as const;
export type ImportSource = (typeof importSources)[number];

export const importSource = pgEnum("import_source", importSources);

export const importItemStates = ["pending", "imported", "already", "not_found", "failed"] as const;
export type ImportItemState = (typeof importItemStates)[number];

export const importItemState = pgEnum("import_item_state", importItemStates);

export const externalIdKinds = ["imdb", "tmdb", "isbn", "steam"] as const;
export type ExternalIdKind = (typeof externalIdKinds)[number];

export const externalIdKind = pgEnum("external_id_kind", externalIdKinds);

export const imports = pgTable(
  "imports",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    source: importSource().notNull(),

    visibility: visibility().notNull(),

    skippedCount: integer().notNull().default(0),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index().on(table.userId)],
);

export const importItems = pgTable(
  "import_items",
  {
    id: uuid().primaryKey().defaultRandom(),
    importId: uuid()
      .notNull()
      .references(() => imports.id, { onDelete: "cascade" }),
    position: integer().notNull(),
    type: mediaType().notNull(),
    title: text().notNull(),
    year: integer(),

    creator: text(),

    externalId: text(),
    externalKind: externalIdKind(),
    status: libraryStatus(),

    rating: integer(),
    review: text(),

    finishedOn: date(),
    state: importItemState().notNull().default("pending"),

    mediaId: uuid().references(() => media.id, { onDelete: "set null" }),
  },
  (table) => [
    unique().on(table.importId, table.position),
    index().on(table.importId, table.state),
    check(
      "import_items_rating_range",
      sql`${table.rating} between 0 and ${sql.raw(String(MAX_RATING))}`,
    ),
  ],
);
