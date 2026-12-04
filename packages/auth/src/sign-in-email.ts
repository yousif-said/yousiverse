import { db } from "@yousiverse/db";
import { type EmailContent, EmailLimitError, renderEmail, sendEmail } from "@yousiverse/email";
import { ProviderError } from "@yousiverse/integrations/errors";
import { APIError } from "better-auth/api";

/** How long an emailed sign-in link works. Email can be slow, so longer than the default 5. */
export const SIGN_IN_LINK_MINUTES = 10;

export function signInEmail(url: string, code: string): EmailContent {
  return renderEmail({
    subject: "Your Yousiverse sign-in link",
    heading: "Sign in to Yousiverse",
    paragraphs: [
      `Use the button below to sign in, or type this code on the sign-in page: ${code}`,
      `Each works once and expires in ${SIGN_IN_LINK_MINUTES} minutes.`,
    ],
    action: { label: "Sign in", url },
    footnotes: [{ text: "If you did not ask for this, you can ignore this email." }],
  });
}

export function newEmailEmail(url: string): EmailContent {
  return renderEmail({
    subject: "Confirm your new Yousiverse email",
    heading: "Confirm your new email",
    paragraphs: [
      "Use the button below to make this the email you sign in to Yousiverse with. Until you do, nothing changes.",
    ],
    action: { label: "Confirm this email", url },
    footnotes: [{ text: "If you did not ask for this, you can ignore this email." }],
  });
}

/** What to tell the person when the email could not go out, for each reason it might not. */
type Refusals = { address: string; daily: string; failed: string };

/**
 * Sends one of the emails an account depends on. A failure becomes an error the page can show
 * as it is: what happened and what to do next. These count as sign-in emails for the limits.
 */
async function sendAccountEmail(email: string, content: EmailContent, refusals: Refusals) {
  try {
    await sendEmail(db, { to: email, kind: "sign_in", content });
  } catch (error) {
    if (error instanceof EmailLimitError) {
      throw new APIError("TOO_MANY_REQUESTS", { message: refusals[error.limit] });
    }
    if (error instanceof ProviderError) {
      console.error(`Could not send "${content.subject}".`, error);
      throw new APIError("SERVICE_UNAVAILABLE", { message: refusals.failed });
    }
    throw error;
  }
}

/** Emails a sign-in link and the code that does the same. */
export function sendSignInEmail(email: string, url: string, code: string): Promise<void> {
  return sendAccountEmail(email, signInEmail(url, code), {
    address:
      "Several sign-in links were just sent to this address. Use the newest one, or wait 15 minutes to ask for another.",
    daily: "No more sign-in emails can be sent today. Sign in another way, or try again tomorrow.",
    failed: "The sign-in email could not be sent. Try again in a little while.",
  });
}

/** Emails the link that confirms a person's new address, to that address. */
export function sendNewEmailEmail(email: string, url: string): Promise<void> {
  return sendAccountEmail(email, newEmailEmail(url), {
    address:
      "Several emails were just sent to this address. Use the newest one, or wait 15 minutes to ask for another.",
    daily: "No more emails can be sent today. Try again tomorrow.",
    failed: "The email could not be sent. Try again in a little while.",
  });
}
