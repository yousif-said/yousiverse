import {
  sendEmailChangedNotice,
  sendNewEmailEmail,
  sendSignInEmail,
  signInEmail,
} from "@yousiverse/auth/sign-in-email";
import { db } from "@yousiverse/db";
import { type EmailKind, sentEmails } from "@yousiverse/db/schema";
import {
  ALERTS_DAILY_LIMIT,
  CHANGE_EMAIL_LIMIT,
  DAILY_LIMIT,
  EmailLimitError,
  remainingToday,
  renderEmail,
  sendEmail,
} from "@yousiverse/email";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const content = renderEmail({ subject: "Hi", heading: "Hi", paragraphs: ["Hello."] });
const MINUTE_MS = 60 * 1000;
const newCode = async () => "482913";

async function alreadySent(
  howMany: number,
  kind: EmailKind,
  minutesAgo: number,
  recipient?: string,
) {
  await db.insert(sentEmails).values(
    Array.from({ length: howMany }, (_, index) => ({
      recipient: recipient ?? `person${index}@example.com`,
      kind,
      sentAt: new Date(Date.now() - minutesAgo * MINUTE_MS),
    })),
  );
}

describe("sendEmail", () => {
  beforeEach(async () => {
    await db.delete(sentEmails);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("sends and records the email, with the address in lowercase", async () => {
    await sendEmail(db, { to: " Ada@Example.com ", kind: "sign_in", content });

    expect(await db.select().from(sentEmails)).toMatchObject([
      { recipient: "ada@example.com", kind: "sign_in" },
    ]);
  });

  it("stops at three sign-in links to one address in 15 minutes", async () => {
    await alreadySent(3, "sign_in", 14, "ada@example.com");

    await expect(
      sendEmail(db, { to: "ADA@example.com", kind: "sign_in", content }),
    ).rejects.toMatchObject({ limit: "address" });
    await sendEmail(db, { to: "grace@example.com", kind: "sign_in", content });
    await db.delete(sentEmails);
    await alreadySent(3, "sign_in", 16, "ada@example.com");
    await sendEmail(db, { to: "ada@example.com", kind: "sign_in", content });

    expect(await db.select().from(sentEmails)).toHaveLength(4);
  });

  it("does not count alert emails against the sign-in links for an address", async () => {
    await alreadySent(5, "alerts", 5, "ada@example.com");

    await sendEmail(db, { to: "ada@example.com", kind: "sign_in", content });

    expect(await db.select().from(sentEmails)).toHaveLength(6);
  });

  it("stops everything at the day's limit", async () => {
    await alreadySent(DAILY_LIMIT, "sign_in", 60);

    const refused = await sendEmail(db, { to: "ada@example.com", kind: "sign_in", content }).catch(
      (error) => error,
    );

    expect(refused).toBeInstanceOf(EmailLimitError);
    expect(refused).toMatchObject({ limit: "daily" });
    expect(await remainingToday(db, "sign_in")).toBe(0);
    expect(await remainingToday(db, "alerts")).toBe(0);
  });

  it("holds alerts to part of the day's limit, leaving room for sign-in links", async () => {
    await alreadySent(ALERTS_DAILY_LIMIT, "alerts", 60);

    expect(await remainingToday(db, "alerts")).toBe(0);
    expect(await remainingToday(db, "sign_in")).toBe(DAILY_LIMIT - ALERTS_DAILY_LIMIT);
    await expect(
      sendEmail(db, { to: "ada@example.com", kind: "alerts", content }),
    ).rejects.toMatchObject({ limit: "daily" });
    await sendEmail(db, { to: "ada@example.com", kind: "sign_in", content });
  });

  it("counts only the last 24 hours, and forgets what is older than two days", async () => {
    await alreadySent(DAILY_LIMIT, "sign_in", 25 * 60);
    await alreadySent(4, "alerts", 49 * 60);

    await sendEmail(db, { to: "ada@example.com", kind: "sign_in", content });

    expect(await remainingToday(db, "sign_in")).toBe(DAILY_LIMIT - 1);
    const kept = await db.select().from(sentEmails);
    expect(kept).toHaveLength(DAILY_LIMIT + 1);
    expect(kept.some((row) => row.kind === "alerts")).toBe(false);
  });

  it("lets only as many through as the limit has room for when several go out at once", async () => {
    await alreadySent(DAILY_LIMIT - 2, "sign_in", 60);

    const outcomes = await Promise.allSettled(
      Array.from({ length: 6 }, (_, index) =>
        sendEmail(db, { to: `new${index}@example.com`, kind: "sign_in", content }),
      ),
    );

    expect(outcomes.filter((outcome) => outcome.status === "fulfilled")).toHaveLength(2);
    expect(await db.$count(sentEmails)).toBe(DAILY_LIMIT);
  });

  it("gives the email service the same key each time the same message is tried again", async () => {
    const keys: string[] = [];
    vi.stubEnv("PROVIDER_FIXTURES", "false");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: URL, init?: RequestInit) => {
        keys.push(new Headers(init?.headers).get("Idempotency-Key") ?? "");
        return Response.json({ id: "abc" });
      }),
    );

    const email = { to: "ada@example.com", kind: "alerts" as const, content };
    await sendEmail(db, { ...email, idempotencyKey: "alerts-1" });
    await sendEmail(db, { ...email, idempotencyKey: "alerts-1" });
    await sendEmail(db, email);
    await sendEmail(db, email);

    expect(keys.slice(0, 2)).toEqual(["alerts-1", "alerts-1"]);
    expect(keys[2]).not.toBe(keys[3]);
  });

  it("records nothing when the email service refuses", async () => {
    vi.stubEnv("PROVIDER_FIXTURES", "false");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({}, { status: 500 })),
    );

    await expect(
      sendEmail(db, { to: "ada@example.com", kind: "sign_in", content }),
    ).rejects.toMatchObject({ provider: "resend" });
    expect(await db.select().from(sentEmails)).toHaveLength(0);
  });
});

describe("sign-in email", () => {
  beforeEach(async () => {
    await db.delete(sentEmails);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("carries the link as a button and as plain text, and says when it expires", () => {
    const url = "https://yousiverse.com/api/auth/magic-link/verify?token=abc&callbackURL=%2F";
    const { subject, html, text } = signInEmail(url, "482913");

    expect(subject).toBe("Your Yousiverse sign-in link");
    expect(html).toContain(
      'href="https://yousiverse.com/api/auth/magic-link/verify?token=abc&amp;callbackURL=%2F"',
    );
    expect(text).toContain(`Sign in: ${url}`);
    expect(text).toContain("expires in 10 minutes");
  });

  it("sends the link and records it", async () => {
    await sendSignInEmail("ada@example.com", "https://yousiverse.com/api/auth/x", newCode);

    expect(await db.select().from(sentEmails)).toMatchObject([
      { recipient: "ada@example.com", kind: "sign_in" },
    ]);
  });

  it("explains a limit in words the sign-in page can show", async () => {
    await alreadySent(3, "sign_in", 1, "ada@example.com");

    await expect(
      sendSignInEmail("ada@example.com", "https://yousiverse.com/api/auth/x", newCode),
    ).rejects.toMatchObject({
      status: "TOO_MANY_REQUESTS",
      body: { message: expect.stringContaining("wait 15 minutes") },
    });
  });

  it("explains an outage without showing the email service's own error", async () => {
    vi.stubEnv("PROVIDER_FIXTURES", "false");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ message: "API key is invalid" }, { status: 403 })),
    );
    vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(
      sendSignInEmail("ada@example.com", "https://yousiverse.com/api/auth/x", newCode),
    ).rejects.toMatchObject({
      status: "SERVICE_UNAVAILABLE",
      body: { message: "The sign-in email could not be sent. Try again in a little while." },
    });
    vi.restoreAllMocks();
  });

  it("makes no new code when the limit refuses the email, so the last code still works", async () => {
    await alreadySent(3, "sign_in", 1, "ada@example.com");
    const makeCode = vi.fn(newCode);

    await expect(
      sendSignInEmail("ada@example.com", "https://yousiverse.com/api/auth/x", makeCode),
    ).rejects.toMatchObject({ status: "TOO_MANY_REQUESTS" });

    expect(makeCode).not.toHaveBeenCalled();
  });
});

describe("changing an email", () => {
  const change = (address: string) =>
    sendNewEmailEmail("user-ada", address, "https://yousiverse.com/api/auth/x");

  beforeEach(async () => {
    await db.delete(sentEmails);
  });

  it("stops at three a day for one account, whatever address each goes to", async () => {
    for (let sent = 0; sent < CHANGE_EMAIL_LIMIT; sent += 1) await change(`ada${sent}@example.com`);

    await expect(change("another@example.com")).rejects.toMatchObject({
      status: "TOO_MANY_REQUESTS",
      body: { message: expect.stringContaining("try again tomorrow") },
    });
    await sendNewEmailEmail("user-grace", "grace@example.com", "https://yousiverse.com/x");
    await sendSignInEmail("ada0@example.com", "https://yousiverse.com/x", newCode);
  });

  it("always leaves room for sign-in links, however many other emails went out", async () => {
    for (const kind of ["alerts", "change_email", "notice"] as const) {
      await alreadySent(await remainingToday(db, kind), kind, 60);
      expect(await remainingToday(db, kind)).toBe(0);
    }

    expect(await remainingToday(db, "sign_in")).toBe(15);
  });

  it("tells the old address, and lets the change stand when that fails", async () => {
    await sendEmailChangedNotice("old@example.com", "new@example.com", "https://yousiverse.com/p");
    expect(await db.select().from(sentEmails)).toMatchObject([
      { recipient: "old@example.com", kind: "notice" },
    ]);

    await alreadySent(DAILY_LIMIT, "sign_in", 60);
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    await sendEmailChangedNotice("old@example.com", "new@example.com", "https://yousiverse.com/p");
    expect(logged).toHaveBeenCalledOnce();
    vi.restoreAllMocks();
  });
});
