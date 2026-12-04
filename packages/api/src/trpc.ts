import { initTRPC, TRPCError } from "@trpc/server";
import { auth, type Session } from "@yousiverse/auth";
import { type Database, db } from "@yousiverse/db";
import { profiles } from "@yousiverse/db/schema";
import { ProviderError, type ProviderErrorKind } from "@yousiverse/integrations/errors";
import { eq } from "drizzle-orm";
import { adminEmails } from "./env";
import type { Later } from "./later";
import { counted } from "./shared-cache";

/** `later` runs work after the response; without it (tests, jobs) that work is done first. */
export type Context = { db: Database; session: Session | null; later?: Later };

/**
 * `resHeaders`, when the caller can send cookies back, receives the session cookies Better Auth
 * renews as it reads them, so the short-lived copy of the session kept in a cookie stays fresh
 * and most requests need no session lookup in the database. A page render cannot set cookies.
 */
export async function createTRPCContext({
  headers,
  resHeaders,
  later,
}: {
  headers: Headers;
  resHeaders?: Headers;
  later: Later;
}): Promise<Context> {
  const { headers: authHeaders, response: session } = await auth.api.getSession({
    headers,
    returnHeaders: true,
  });
  for (const cookie of authHeaders.getSetCookie()) resHeaders?.append("set-cookie", cookie);
  return { db, session, later };
}

const t = initTRPC.context<Context>().create();

const providerErrorCodes = {
  not_found: "NOT_FOUND",
  rate_limited: "TOO_MANY_REQUESTS",
  unavailable: "SERVICE_UNAVAILABLE",
  invalid_response: "BAD_GATEWAY",
} satisfies Record<ProviderErrorKind, TRPCError["code"]>;

/** Turns a failed call to an external provider into the matching API error. */
const providerErrors = t.middleware(async ({ next }) => {
  const result = await next();
  if (!result.ok && result.error.cause instanceof ProviderError) {
    const { cause } = result.error;
    throw new TRPCError({ code: providerErrorCodes[cause.kind], message: cause.message, cause });
  }
  return result;
});

export const router = t.router;
export const publicProcedure = t.procedure.use(providerErrors);

/** How many changes one person may make in a minute. Far more than anyone makes by hand. */
const WRITES_PER_MINUTE = 120;

/**
 * Everything but the three open procedures needs an account. One account's changes are counted
 * a minute at a time, in the shared cache, so a script cannot flood the app with them; reading
 * is not counted, so pages wait on nothing extra. Without the shared cache nothing is counted.
 */
export const protectedProcedure = publicProcedure.use(async ({ ctx, type, next }) => {
  if (!ctx.session) throw new TRPCError({ code: "UNAUTHORIZED" });
  if (type === "mutation") {
    const writes = await counted(`writes:${ctx.session.user.id}`, 60);
    if (writes !== null && writes > WRITES_PER_MINUTE) {
      throw new TRPCError({
        code: "TOO_MANY_REQUESTS",
        message: "You are doing that too fast. Wait a minute and try again.",
      });
    }
  }
  return next({ ctx: { ...ctx, session: ctx.session } });
});

/**
 * Whether this is the owner: one of the people named in ADMIN_EMAILS, signed in with a
 * confirmed email. The owner is set where the app is deployed, never in the database, so
 * nobody can be made one from inside the app and the owner cannot be locked out of it.
 */
export function isOwner(session: Session | null): boolean {
  if (!session?.user.emailVerified) return false;
  return adminEmails.has(session.user.email.toLowerCase());
}

/** Whether this person may review links and reports: the owner, or a reviewer the owner chose. */
export async function canReview({ db, session }: Context): Promise<boolean> {
  if (!session) return false;
  if (isOwner(session)) return true;
  const [profile] = await db
    .select({ role: profiles.role })
    .from(profiles)
    .where(eq(profiles.userId, session.user.id));
  return profile?.role === "reviewer";
}

/** For what reviewers do. Named for the pages it guards, under `/admin`. */
export const adminProcedure = protectedProcedure.use(async ({ ctx, next }) => {
  if (!(await canReview(ctx))) throw new TRPCError({ code: "FORBIDDEN" });
  return next();
});

/** For what only the owner does: choosing the reviewers. */
export const ownerProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (!isOwner(ctx.session)) throw new TRPCError({ code: "FORBIDDEN" });
  return next();
});
