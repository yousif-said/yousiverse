import { z } from "zod";

const parsed = z
  .object({
    ADMIN_EMAILS: z.string().default(""),
    CONTACT_EMAIL: z.email().optional(),
    // Read by the Inngest SDK itself. Validated here so a blank value is caught at startup.
    INNGEST_SIGNING_KEY: z.string().min(1).optional(),
    INNGEST_EVENT_KEY: z.string().min(1).optional(),
  })
  .parse(process.env);

/** The sign-in emails of the people who review suggested links. Nobody can when it is empty. */
export const adminEmails = new Set(
  parsed.ADMIN_EMAILS.split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean),
);

/** Where the privacy page tells people to write. Set where the app is deployed, never in code. */
export const contactEmail = parsed.CONTACT_EMAIL ?? null;
