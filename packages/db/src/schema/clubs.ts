import { sql } from "drizzle-orm";
import { check, index, pgEnum, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { users } from "./auth";
import { media, mediaType } from "./media";

/** Who may join a club: anyone, or only people given its invite link. */
export const clubAccessLevels = ["public", "invite_only"] as const;
export type ClubAccess = (typeof clubAccessLevels)[number];

export const clubAccess = pgEnum("club_access", clubAccessLevels);

/**
 * The pictures a club once chose to fly over its page. No longer read or written: a club's
 * banner is now drawn from its media types. Kept so the previous deploy still works; drop the
 * column and this enum in a later migration.
 */
export const clubBanners = [
  "nebula",
  "aurora",
  "eclipse",
  "comet",
  "tide",
  "ember",
  "dusk",
  "orbit",
] as const;
export type ClubBanner = (typeof clubBanners)[number];

export const clubBanner = pgEnum("club_banner", clubBanners);

/** A group of people around some kinds of media: a book club, a film and TV club. */
export const clubs = pgTable(
  "clubs",
  {
    id: uuid().primaryKey().defaultRandom(),
    // The person who runs the club. Deleting an account first passes its clubs to another
    // member (`profiles.deleteAccount`), so only a club with nobody else goes with it.
    ownerId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text().notNull(),
    description: text(),
    access: clubAccess().notNull(),
    banner: clubBanner().notNull().default("nebula"),
    // The media types the club covers. Everything the club shows is limited to these.
    mediaTypes: mediaType().array().notNull(),
    // The secret in the club's invite link. Changing it stops the old link working.
    inviteCode: text().notNull().unique(),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    check("clubs_media_types_not_empty", sql`cardinality(${table.mediaTypes}) > 0`),
    index().on(table.ownerId),
  ],
);

/** A person in a club. The club's owner has a row here too. */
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

/** A title a club has chosen. Always one of the media types the club covers. */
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
    // The member who picked it. The pick stays if they leave or delete their account.
    addedBy: text().references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [unique().on(table.clubId, table.mediaId), index().on(table.mediaId)],
);

/**
 * A member's invitation to a friend to join a club. It waits until the friend accepts, which
 * makes them a member, or declines; either way the row goes.
 */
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
    // The invitation stands if the member who sent it leaves or deletes their account.
    invitedBy: text().references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [unique().on(table.clubId, table.userId), index().on(table.userId)],
);

/** A discussion in a club: an opening post that members reply to. */
export const clubThreads = pgTable(
  "club_threads",
  {
    id: uuid().primaryKey().defaultRandom(),
    clubId: uuid()
      .notNull()
      .references(() => clubs.id, { onDelete: "cascade" }),
    // The member who started it. The discussion stays if they leave or delete their account.
    authorId: text().references(() => users.id, { onDelete: "set null" }),
    title: text().notNull(),
    body: text().notNull(),
    // The pick the discussion is about, if it is about one. The discussion outlives the pick.
    mediaId: uuid().references(() => media.id, { onDelete: "set null" }),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
    // When it was started or last replied to. A club lists its discussions by this.
    activeAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index().on(table.clubId, table.activeAt), index().on(table.mediaId)],
);

/** A reply in a club discussion. */
export const clubReplies = pgTable(
  "club_replies",
  {
    id: uuid().primaryKey().defaultRandom(),
    threadId: uuid()
      .notNull()
      .references(() => clubThreads.id, { onDelete: "cascade" }),
    authorId: text().references(() => users.id, { onDelete: "set null" }),
    body: text().notNull(),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index().on(table.threadId, table.createdAt)],
);
