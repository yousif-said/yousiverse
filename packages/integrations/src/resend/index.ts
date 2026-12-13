import { z } from "zod";
import { env } from "../env";
import { requestJson } from "../http";

const EMAILS_URL = "https://api.resend.com/emails";

const sentResponse = z.object({ id: z.string() });

export type OutgoingEmail = {
  to: string;
  subject: string;
  html: string;

  text: string;
};

export async function sendEmail(email: OutgoingEmail, idempotencyKey: string): Promise<string> {
  const { id } = await requestJson("resend", new URL(EMAILS_URL), sentResponse, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey,
    },
    body: JSON.stringify({ from: env.EMAIL_FROM, ...email }),
  });
  return id;
}
