import { initTRPC, TRPCError } from "@trpc/server";
import { auth, type Session } from "@yousiverse/auth";
import { type Database, db } from "@yousiverse/db";
import { profiles } from "@yousiverse/db/schema";
import { ProviderError, type ProviderErrorKind } from "@yousiverse/integrations/errors";
import { eq } from "drizzle-orm";
import { adminEmails } from "./env";

export type Context = { db: Database; session: Session | null };

export async function createTRPCContext({ headers }: { headers: Headers }): Promise<Context> {
  return { db, session: await auth.api.getSession({ headers }) };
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

export const protectedProcedure = publicProcedure.use(({ ctx, next }) => {
  if (!ctx.session) throw new TRPCError({ code: "UNAUTHORIZED" });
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
