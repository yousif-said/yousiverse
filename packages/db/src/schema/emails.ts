import { index, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const emailKinds = ["sign_in", "alerts", "change_email", "notice"] as const;
export type EmailKind = (typeof emailKinds)[number];

export const emailKind = pgEnum("email_kind", emailKinds);

export const sentEmails = pgTable(
  "sent_emails",
  {
    id: uuid().primaryKey().defaultRandom(),
    recipient: text().notNull(),
    kind: emailKind().notNull(),
    sentAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index().on(table.recipient, table.sentAt), index().on(table.sentAt)],
);
