import { z } from "zod";

const parsed = z
  .object({
    ADMIN_EMAILS: z.string().default(""),
    CONTACT_EMAIL: z.email().optional(),
    // Read by the Inngest SDK itself. Validated here so a blank value is caught at startup.
    INNGEST_SIGNING_KEY: z.string().min(1).optional(),
    INNGEST_EVENT_KEY: z.string().min(1).optional(),
    // Upstash Redis, shared by every server. Vercel's Upstash integration names them KV_.
    UPSTASH_REDIS_REST_URL: z.url().optional(),
    UPSTASH_REDIS_REST_TOKEN: z.string().min(1).optional(),
    KV_REST_API_URL: z.url().optional(),
    KV_REST_API_TOKEN: z.string().min(1).optional(),
    // Vercel Blob, where uploaded profile pictures are kept. Without it nobody can upload one.
    BLOB_READ_WRITE_TOKEN: z.string().min(1).optional(),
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

const redisUrl = parsed.UPSTASH_REDIS_REST_URL ?? parsed.KV_REST_API_URL;
const redisToken = parsed.UPSTASH_REDIS_REST_TOKEN ?? parsed.KV_REST_API_TOKEN;
/** Where provider answers are shared between servers. Without it each server keeps its own. */
export const sharedCacheConfig =
  redisUrl && redisToken ? { url: redisUrl, token: redisToken } : null;

/** The token for Vercel Blob. Null where it is not set, and uploading a picture is then not offered. */
export const pictureStoreToken = parsed.BLOB_READ_WRITE_TOKEN ?? null;
