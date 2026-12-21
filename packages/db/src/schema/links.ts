import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { users } from "./auth";
import { media, mediaType } from "./media";

export const linkKinds = ["adaptation_of", "sequel_of", "same_franchise"] as const;
export type LinkKind = (typeof linkKinds)[number];

export const linkKind = pgEnum("link_kind", linkKinds);

export const linkSources = ["wikidata", "manual"] as const;
export type LinkSource = (typeof linkSources)[number];

export const linkSource = pgEnum("link_source", linkSources);

export const mediaLinks = pgTable(
  "media_links",
  {
    id: uuid().primaryKey().defaultRandom(),
    fromMediaId: uuid()
      .notNull()
      .references(() => media.id, { onDelete: "cascade" }),
    toMediaId: uuid()
      .notNull()
      .references(() => media.id, { onDelete: "cascade" }),
    kind: linkKind().notNull(),
    source: linkSource().notNull(),
    verifiedBy: text().references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    check("media_links_not_self", sql`${table.fromMediaId} <> ${table.toMediaId}`),
    uniqueIndex("media_links_pair_unique").on(
      sql`least(${table.fromMediaId}, ${table.toMediaId})`,
      sql`greatest(${table.fromMediaId}, ${table.toMediaId})`,
    ),
    index().on(table.fromMediaId),
    index().on(table.toMediaId),
  ],
);

export const suggestionStates = ["pending", "approved", "rejected"] as const;
export type SuggestionState = (typeof suggestionStates)[number];

export const suggestionState = pgEnum("suggestion_state", suggestionStates);

export const linkSuggestions = pgTable(
  "link_suggestions",
  {
    id: uuid().primaryKey().defaultRandom(),
    mediaId: uuid()
      .notNull()
      .references(() => media.id, { onDelete: "cascade" }),
    targetType: mediaType().notNull(),
    targetProviderId: text().notNull(),
    targetTitle: text().notNull(),
    kind: linkKind().notNull(),
    reversed: boolean().notNull().default(false),
    franchise: text(),
    state: suggestionState().notNull().default("pending"),
    suggestedBy: text().references(() => users.id, { onDelete: "set null" }),
    reviewedBy: text().references(() => users.id, { onDelete: "set null" }),
    reviewedAt: timestamp({ withTimezone: true }),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    unique().on(table.mediaId, table.targetType, table.targetProviderId),
    index().on(table.state, table.createdAt),
    index().on(table.suggestedBy, table.state),
  ],
);

export const universes = pgTable("universes", {
  id: uuid().primaryKey().defaultRandom(),
  mediaId: uuid()
    .notNull()
    .unique()
    .references(() => media.id, { onDelete: "cascade" }),
  name: text().notNull(),
  description: text(),
  updatedBy: text().references(() => users.id, { onDelete: "set null" }),
  updatedAt: timestamp({ withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
});

export const linkChecks = pgTable("link_checks", {
  mediaId: uuid()
    .primaryKey()
    .references(() => media.id, { onDelete: "cascade" }),
  checkedAt: timestamp({ withTimezone: true }).notNull(),
});
