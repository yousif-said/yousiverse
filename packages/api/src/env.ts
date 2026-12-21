import { z } from "zod";

const parsed = z
  .object({
    ADMIN_EMAILS: z.string().default(""),
    CONTACT_EMAIL: z.email().optional(),
    INNGEST_SIGNING_KEY: z.string().min(1).optional(),
    INNGEST_EVENT_KEY: z.string().min(1).optional(),
    UPSTASH_REDIS_REST_URL: z.url().optional(),
    UPSTASH_REDIS_REST_TOKEN: z.string().min(1).optional(),
    KV_REST_API_URL: z.url().optional(),
    KV_REST_API_TOKEN: z.string().min(1).optional(),
    BLOB_READ_WRITE_TOKEN: z.string().min(1).optional(),
    APPLE_TEAM_ID: z
      .string()
      .regex(/^[A-Z0-9]{10}$/)
      .optional(),
    IOS_BUNDLE_ID: z.string().min(1).default("app.yousiverse"),
  })
  .parse(process.env);

export const adminEmails = new Set(
  parsed.ADMIN_EMAILS.split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean),
);

export const contactEmail = parsed.CONTACT_EMAIL ?? null;
export const appleTeamId = parsed.APPLE_TEAM_ID ?? null;
export const iosBundleId = parsed.IOS_BUNDLE_ID;

const redisUrl = parsed.UPSTASH_REDIS_REST_URL ?? parsed.KV_REST_API_URL;
const redisToken = parsed.UPSTASH_REDIS_REST_TOKEN ?? parsed.KV_REST_API_TOKEN;
export const sharedCacheConfig =
  redisUrl && redisToken ? { url: redisUrl, token: redisToken } : null;

export const pictureStoreToken = parsed.BLOB_READ_WRITE_TOKEN ?? null;
