import { db } from "@yousiverse/db";
import { type EmailContent, EmailLimitError, renderEmail, sendEmail } from "@yousiverse/email";
import { ProviderError } from "@yousiverse/integrations/errors";
import { APIError } from "better-auth/api";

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

export function emailChangedEmail(newEmail: string, helpUrl: string): EmailContent {
  return renderEmail({
    subject: "Your Yousiverse email was changed",
    heading: "Your email was changed",
    paragraphs: [
      `Your account now signs in with ${newEmail}. This address no longer works for it.`,
      "If this was not you, write to us right away. Our address is at the end of the privacy page.",
    ],
    action: { label: "Open the privacy page", url: helpUrl },
  });
}

type Refusals = { address: string; daily: string; failed: string };

async function sendAccountEmail(email: Parameters<typeof sendEmail>[1], refusals: Refusals) {
  try {
    await sendEmail(db, email);
  } catch (error) {
    if (error instanceof EmailLimitError) {
      throw new APIError("TOO_MANY_REQUESTS", { message: refusals[error.limit] });
    }
    if (error instanceof ProviderError) {
      console.error(`Could not send a "${email.kind}" email.`, error);
      throw new APIError("SERVICE_UNAVAILABLE", { message: refusals.failed });
    }
    throw error;
  }
}

/** The code is made only once the limits allow the email, so a refused request leaves the last code working. */
export function sendSignInEmail(
  email: string,
  url: string,
  newCode: () => Promise<string>,
): Promise<void> {
  return sendAccountEmail(
    { to: email, kind: "sign_in", content: async () => signInEmail(url, await newCode()) },
    {
      address:
        "Several sign-in links were just sent to this address. Use the newest one, or wait 15 minutes to ask for another.",
      daily:
        "No more sign-in emails can be sent today. Sign in another way, or try again tomorrow.",
      failed: "The sign-in email could not be sent. Try again in a little while.",
    },
  );
}

export function sendNewEmailEmail(userId: string, email: string, url: string): Promise<void> {
  return sendAccountEmail(
    { to: email, kind: "change_email", countedFor: userId, content: newEmailEmail(url) },
    {
      address:
        "You asked to change your email several times today. Use the newest link, or try again tomorrow.",
      daily: "No more emails can be sent today. Try again tomorrow.",
      failed: "The email could not be sent. Try again in a little while.",
    },
  );
}

/** Tells the old address. The change has already happened, so a failure here is only logged. */
export async function sendEmailChangedNotice(
  oldEmail: string,
  newEmail: string,
  helpUrl: string,
): Promise<void> {
  try {
    await sendEmail(db, {
      to: oldEmail,
      kind: "notice",
      content: emailChangedEmail(newEmail, helpUrl),
    });
  } catch (error) {
    console.error("Could not tell an old address that its account's email changed.", error);
  }
}
