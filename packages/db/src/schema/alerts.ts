import { sql } from "drizzle-orm";
import {
  boolean,
  check,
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
import { media } from "./media";

export const alertKinds = ["on_my_subscriptions", "streamable", "price_at_most"] as const;
export type AlertKind = (typeof alertKinds)[number];

export const alertKind = pgEnum("alert_kind", alertKinds);

export const alerts = pgTable(
  "alerts",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    mediaId: uuid()
      .notNull()
      .references(() => media.id, { onDelete: "cascade" }),
    kind: alertKind().notNull(),

    targetCents: integer(),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),

    triggeredAt: timestamp({ withTimezone: true }),

    outcome: text(),

    notifiedAt: timestamp({ withTimezone: true }),

    seenAt: timestamp({ withTimezone: true }),
  },
  (table) => [
    unique().on(table.userId, table.mediaId, table.kind),

    index().on(table.mediaId, table.triggeredAt),
    check(
      "alerts_price_has_target",
      sql`(${table.kind} = 'price_at_most') = (${table.targetCents} is not null)`,
    ),
    check("alerts_target_positive", sql`${table.targetCents} is null or ${table.targetCents} > 0`),
  ],
);

export const emailPreferences = pgTable("email_preferences", {
  userId: text()
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  alertEmails: boolean().notNull().default(true),
  unsubscribeToken: text().notNull().unique(),
});
