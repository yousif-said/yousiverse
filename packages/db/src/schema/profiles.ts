import { pgEnum, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { users } from "./auth";
import { visibility } from "./library";

/**
 * What a person may do beyond their own things. A reviewer approves franchise links and reads
 * reports. The owner (named in ADMIN_EMAILS, not here) can do the same and chooses the reviewers.
 */
export const memberRoles = ["member", "reviewer"] as const;
export type MemberRole = (typeof memberRoles)[number];

export const memberRole = pgEnum("member_role", memberRoles);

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
  createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
});
