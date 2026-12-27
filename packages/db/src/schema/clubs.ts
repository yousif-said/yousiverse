import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  check,
  index,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { users } from "./auth";
import { media, mediaType } from "./media";

export const clubAccessLevels = ["public", "invite_only"] as const;
export type ClubAccess = (typeof clubAccessLevels)[number];

export const clubAccess = pgEnum("club_access", clubAccessLevels);

export const clubs = pgTable(
  "clubs",
  {
    id: uuid().primaryKey().defaultRandom(),
    ownerId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text().notNull(),
    description: text(),
    access: clubAccess().notNull(),
    mediaTypes: mediaType().array().notNull(),
    pictureKind: text(),
    pictureDrawing: text(),
    pictureUrl: text(),
    inviteCode: text().notNull().unique(),
    currentPickId: uuid().references((): AnyPgColumn => clubPicks.id, { onDelete: "set null" }),
    currentPickSetAt: timestamp({ withTimezone: true }),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    check("clubs_media_types_not_empty", sql`cardinality(${table.mediaTypes}) > 0`),
    index().on(table.ownerId),
    index().on(table.access),
  ],
);

export const clubMembers = pgTable(
  "club_members",
  {
    id: uuid().primaryKey().defaultRandom(),
    clubId: uuid()
      .notNull()
      .references(() => clubs.id, { onDelete: "cascade" }),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [unique().on(table.clubId, table.userId), index().on(table.userId)],
);

export const clubPicks = pgTable(
  "club_picks",
  {
    id: uuid().primaryKey().defaultRandom(),
    clubId: uuid()
      .notNull()
      .references(() => clubs.id, { onDelete: "cascade" }),
    mediaId: uuid()
      .notNull()
      .references(() => media.id, { onDelete: "cascade" }),
    addedBy: text().references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [unique().on(table.clubId, table.mediaId), index().on(table.mediaId)],
);

export const clubInvites = pgTable(
  "club_invites",
  {
    id: uuid().primaryKey().defaultRandom(),
    clubId: uuid()
      .notNull()
      .references(() => clubs.id, { onDelete: "cascade" }),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    invitedBy: text().references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [unique().on(table.clubId, table.userId), index().on(table.userId)],
);

export const clubThreads = pgTable(
  "club_threads",
  {
    id: uuid().primaryKey().defaultRandom(),
    clubId: uuid()
      .notNull()
      .references(() => clubs.id, { onDelete: "cascade" }),
    authorId: text().references(() => users.id, { onDelete: "set null" }),
    title: text().notNull(),
    body: text().notNull(),
    mediaId: uuid().references(() => media.id, { onDelete: "set null" }),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
    editedAt: timestamp({ withTimezone: true }),
    activeAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index().on(table.clubId, table.activeAt),
    index().on(table.mediaId),
    index().on(table.authorId),
  ],
);

export const clubReplies = pgTable(
  "club_replies",
  {
    id: uuid().primaryKey().defaultRandom(),
    threadId: uuid()
      .notNull()
      .references(() => clubThreads.id, { onDelete: "cascade" }),
    parentId: uuid().references((): AnyPgColumn => clubReplies.id, { onDelete: "cascade" }),
    authorId: text().references(() => users.id, { onDelete: "set null" }),
    body: text().notNull(),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
    editedAt: timestamp({ withTimezone: true }),
  },
  (table) => [
    index().on(table.threadId, table.createdAt),
    index().on(table.parentId),
    index().on(table.authorId),
  ],
);
