import type { Database } from "@yousiverse/db";
import { type EmailKind, sentEmails } from "@yousiverse/db/schema";
import { sendEmail as sendThroughResend } from "@yousiverse/integrations/resend";
import { and, count, eq, gte, lt, sql } from "drizzle-orm";
import type { EmailContent } from "./layout";

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;

export const DAILY_LIMIT = 95;
export const ALERTS_DAILY_LIMIT = 60;
export const SIGN_IN_LIMIT = 3;
export const SIGN_IN_WINDOW_MS = 15 * MINUTE_MS;
export const CHANGE_EMAIL_LIMIT = 3;
const KEEP_LOG_MS = 2 * DAY_MS;

// What each kind may use of the day's allowance. Together they leave 15 that only sign-in links can use.
const DAILY_LIMITS: Partial<Record<EmailKind, number>> = {
  alerts: ALERTS_DAILY_LIMIT,
  change_email: 10,
  notice: 10,
};

const RECIPIENT_LIMITS: Partial<Record<EmailKind, { most: number; withinMs: number }>> = {
  sign_in: { most: SIGN_IN_LIMIT, withinMs: SIGN_IN_WINDOW_MS },
  change_email: { most: CHANGE_EMAIL_LIMIT, withinMs: DAY_MS },
};

export type EmailLimit = "address" | "daily";

export class EmailLimitError extends Error {
  constructor(readonly limit: EmailLimit) {
    super(`Email not sent: the ${limit} limit has been reached.`);
    this.name = "EmailLimitError";
  }
}

type Reader = Pick<Database, "select">;

export async function remainingToday(db: Reader, kind: EmailKind): Promise<number> {
  const dayAgo = new Date(Date.now() - DAY_MS);
  const [[all], [ofKind]] = await Promise.all([
    db.select({ total: count() }).from(sentEmails).where(gte(sentEmails.sentAt, dayAgo)),
    db
      .select({ total: count() })
      .from(sentEmails)
      .where(and(gte(sentEmails.sentAt, dayAgo), eq(sentEmails.kind, kind))),
  ]);
  const left = DAILY_LIMIT - (all?.total ?? 0);
  return Math.max(0, Math.min(left, (DAILY_LIMITS[kind] ?? DAILY_LIMIT) - (ofKind?.total ?? 0)));
}

function reserve(db: Database, recipient: string, kind: EmailKind): Promise<string> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('sent_emails'))`);

    const limit = RECIPIENT_LIMITS[kind];
    if (limit) {
      const [recent] = await tx
        .select({ total: count() })
        .from(sentEmails)
        .where(
          and(
            eq(sentEmails.recipient, recipient),
            eq(sentEmails.kind, kind),
            gte(sentEmails.sentAt, new Date(Date.now() - limit.withinMs)),
          ),
        );
      if ((recent?.total ?? 0) >= limit.most) throw new EmailLimitError("address");
    }
    if ((await remainingToday(tx, kind)) === 0) throw new EmailLimitError("daily");

    const [reserved] = await tx
      .insert(sentEmails)
      .values({ recipient, kind })
      .returning({ id: sentEmails.id });
    if (!reserved) throw new Error("Recording an email returned no row.");
    return reserved.id;
  });
}

export async function sendEmail(
  db: Database,
  email: {
    to: string;
    kind: EmailKind;
    /** A function is called only once the limits have let the email through. */
    content: EmailContent | (() => Promise<EmailContent>);
    /** Whose limit this counts toward, when that is not the address it goes to. */
    countedFor?: string;
    idempotencyKey?: string;
  },
): Promise<void> {
  const recipient = email.to.trim().toLowerCase();
  const recordId = await reserve(db, email.countedFor ?? recipient, email.kind);

  try {
    const content = typeof email.content === "function" ? await email.content() : email.content;
    if (process.env.NODE_ENV === "development") {
      console.info(`\nEmail to ${recipient}: ${content.subject}\n${content.text}\n`);
    } else {
      await sendThroughResend({ to: recipient, ...content }, email.idempotencyKey ?? recordId);
    }
  } catch (error) {
    await db.delete(sentEmails).where(eq(sentEmails.id, recordId));
    throw error;
  }
  await db.delete(sentEmails).where(lt(sentEmails.sentAt, new Date(Date.now() - KEEP_LOG_MS)));
}
