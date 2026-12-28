import { initTRPC, TRPCError } from "@trpc/server";
import { auth, type Session } from "@yousiverse/auth";
import { type Database, db } from "@yousiverse/db";
import { profiles } from "@yousiverse/db/schema";
import { ProviderError, type ProviderErrorKind } from "@yousiverse/integrations/errors";
import { and, eq, isNotNull } from "drizzle-orm";
import { adminEmails } from "./env";
import type { Later } from "./later";
import { counted } from "./shared-cache";

export type Context = {
  db: Database;
  session: Session | null;
  later?: Later;
  /** Set for a real request, so the answer is read once however many procedures it calls. */
  suspended?: () => Promise<boolean>;
};

async function readSuspended(db: Database, userId: string): Promise<boolean> {
  const [held] = await db
    .select({ userId: profiles.userId })
    .from(profiles)
    .where(and(eq(profiles.userId, userId), isNotNull(profiles.suspendedAt)));
  return held !== undefined;
}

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
  let suspended: Promise<boolean> | undefined;
  return {
    db,
    session,
    later,
    suspended: () => {
      suspended ??= session ? readSuspended(db, session.user.id) : Promise.resolve(false);
      return suspended;
    },
  };
}

const t = initTRPC.context<Context>().create();

const providerErrorCodes = {
  not_found: "NOT_FOUND",
  rate_limited: "TOO_MANY_REQUESTS",
  unavailable: "SERVICE_UNAVAILABLE",
  invalid_response: "BAD_GATEWAY",
} satisfies Record<ProviderErrorKind, TRPCError["code"]>;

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

const WRITES_PER_MINUTE = 120;
const ASKS_PER_MINUTE = 180;

const slowDown = () =>
  new TRPCError({
    code: "TOO_MANY_REQUESTS",
    message: "Too many requests. Try again in a minute.",
  });

export const SUSPENDED_MESSAGE =
  "Your account is suspended. You can still download your data or delete your account on the website.";

/** For what a suspended person may still do: export their data and delete their account. */
export const accountProcedure = publicProcedure.use(async ({ ctx, type, next }) => {
  if (!ctx.session) throw new TRPCError({ code: "UNAUTHORIZED" });
  if (type === "mutation") {
    const writes = await counted(`writes:${ctx.session.user.id}`, 60);
    if (writes > WRITES_PER_MINUTE) throw slowDown();
  }
  return next({ ctx: { ...ctx, session: ctx.session } });
});

export const protectedProcedure = accountProcedure.use(async ({ ctx, next }) => {
  const suspended = ctx.suspended ?? (() => readSuspended(ctx.db, ctx.session.user.id));
  if (await suspended()) {
    throw new TRPCError({ code: "FORBIDDEN", message: SUSPENDED_MESSAGE });
  }
  return next();
});

/** For anything that can ask a provider: search, a title's page, Discover, where to watch. */
export const askingProcedure = protectedProcedure.use(async ({ ctx, next }) => {
  if ((await counted(`asks:${ctx.session.user.id}`, 60)) > ASKS_PER_MINUTE) throw slowDown();
  return next();
});

export function isOwner(session: Session | null): boolean {
  if (!session?.user.emailVerified) return false;
  return adminEmails.has(session.user.email.toLowerCase());
}

export async function canReview({ db, session }: Context): Promise<boolean> {
  if (!session) return false;
  if (isOwner(session)) return true;
  const [profile] = await db
    .select({ role: profiles.role })
    .from(profiles)
    .where(eq(profiles.userId, session.user.id));
  return profile?.role === "reviewer";
}

export const adminProcedure = protectedProcedure.use(async ({ ctx, next }) => {
  if (!(await canReview(ctx))) throw new TRPCError({ code: "FORBIDDEN" });
  return next();
});

export const ownerProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (!isOwner(ctx.session)) throw new TRPCError({ code: "FORBIDDEN" });
  return next();
});
