import { pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { users } from "./auth";
import { visibility } from "./library";
import { media } from "./media";

/**
 * What a person may do beyond their own things. A reviewer approves franchise links and reads
 * reports. The owner (named in ADMIN_EMAILS, not here) can do the same and chooses the reviewers.
 */
export const memberRoles = ["member", "reviewer"] as const;
export type MemberRole = (typeof memberRoles)[number];

export const memberRole = pgEnum("member_role", memberRoles);

/**
 * What a person's picture is: their initials (everyone's, until they choose), one of the app's
 * own drawings, a picture they uploaded, or the poster of a title in their library.
 */
export const pictureKinds = ["initials", "drawn", "upload", "poster"] as const;
export type PictureKind = (typeof pictureKinds)[number];

export const pictureKind = pgEnum("picture_kind", pictureKinds);

/**
 * The public side of an account. A person has no profile until they choose a username, and
 * until then nothing they post is credited to them by name.
 */
export const profiles = pgTable("profiles", {
  userId: text()
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  // Lowercase letters, digits, and underscores. Used in the profile's address: /u/<username>.
  username: text().notNull().unique(),
  // The name shown beside their username. `users.name` holds the two joined, because Better
  // Auth owns that column; these are what the person typed. Empty only for a profile made
  // before first names were asked for, whose owner is asked the next time they visit.
  firstName: text().notNull().default(""),
  lastName: text(),
  role: memberRole().notNull().default("member"),
  // Who sees what the person adds unless they say otherwise for one thing. Null until they
  // are asked, which is the first time they save anything.
  defaultVisibility: visibility(),
  pictureKind: pictureKind().notNull().default("initials"),
  // Which drawing, for "drawn". The drawings are named in packages/api/src/drawings.ts.
  pictureDrawing: text(),
  // Where an uploaded picture is kept in Vercel Blob, for "upload".
  pictureUrl: text(),
  // The title whose poster it is, for "poster". Initials are shown if the title is ever deleted.
  pictureMediaId: uuid().references(() => media.id, { onDelete: "set null" }),
  // When they last looked at what their clubs posted, on the notifications page. Null until
  // they first do.
  clubPostsSeenAt: timestamp({ withTimezone: true }),
  createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
});
