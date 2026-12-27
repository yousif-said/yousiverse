import { pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { users } from "./auth";
import { visibility } from "./library";
import { media } from "./media";

export const memberRoles = ["member", "reviewer"] as const;
export type MemberRole = (typeof memberRoles)[number];

export const memberRole = pgEnum("member_role", memberRoles);

export const pictureKinds = ["initials", "drawn", "upload", "poster"] as const;
export type PictureKind = (typeof pictureKinds)[number];

export const pictureKind = pgEnum("picture_kind", pictureKinds);

export const profiles = pgTable("profiles", {
  userId: text()
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  username: text().notNull().unique(),
  firstName: text().notNull().default(""),
  lastName: text(),
  role: memberRole().notNull().default("member"),
  defaultVisibility: visibility(),
  pictureKind: pictureKind().notNull().default("initials"),
  pictureDrawing: text(),
  pictureUrl: text(),
  pictureMediaId: uuid().references(() => media.id, { onDelete: "set null" }),
  clubPostsSeenAt: timestamp({ withTimezone: true }),
  // Sections this person folded away, by name, so they stay folded wherever they sign in.
  collapsed: text().array().notNull().default([]),
  suspendedAt: timestamp({ withTimezone: true }),
  createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
});
