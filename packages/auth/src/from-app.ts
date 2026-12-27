import { createHash, randomBytes } from "node:crypto";
import { db } from "@yousiverse/db";
import type { BetterAuthPlugin } from "better-auth";
import {
  APIError,
  createAuthEndpoint,
  formCsrfMiddleware,
  getSessionFromCtx,
  sessionMiddleware,
} from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import { z } from "zod";

const MINUTES = 2;

const withToken = z.object({ token: z.string().min(1).max(200) });

const identifierOf = (token: string) =>
  `from-app:${createHash("sha256").update(token).digest("base64url")}`;

const usedUp = () => new APIError("NOT_FOUND", { message: "This link no longer works." });

/**
 * Signs someone in on the website from the phone app, where they are signed in already. The app
 * asks for a token and opens the website with it; the website says whose account it is, and trades
 * it, once, for a session of its own, so signing out of one leaves the other signed in.
 */
export const fromApp = {
  id: "from-app",
  endpoints: {
    startFromApp: createAuthEndpoint(
      "/from-app/start",
      { method: "POST", use: [sessionMiddleware] },
      async (ctx) => {
        const token = randomBytes(32).toString("base64url");
        await ctx.context.internalAdapter.createVerificationValue({
          identifier: identifierOf(token),
          value: ctx.context.session.user.id,
          expiresAt: new Date(Date.now() + MINUTES * 60_000),
        });
        return ctx.json({ token });
      },
    ),
    lookFromApp: createAuthEndpoint(
      "/from-app/look",
      { method: "POST", body: withToken },
      async (ctx) => {
        const kept = await ctx.context.internalAdapter.findVerificationValue(
          identifierOf(ctx.body.token),
        );
        if (!kept || kept.expiresAt < new Date()) throw usedUp();
        const profile = await db.query.profiles.findFirst({
          columns: { username: true },
          where: ({ userId }, { eq }) => eq(userId, kept.value),
        });
        const session = await getSessionFromCtx(ctx);
        return ctx.json({
          username: profile?.username ?? null,
          signedIn: session?.user.id === kept.value,
        });
      },
    ),
    finishFromApp: createAuthEndpoint(
      "/from-app/finish",
      { method: "POST", body: withToken, use: [formCsrfMiddleware] },
      async (ctx) => {
        const { internalAdapter } = ctx.context;
        const kept = await internalAdapter.consumeVerificationValue(identifierOf(ctx.body.token));
        if (!kept || kept.expiresAt < new Date()) throw usedUp();
        const user = await internalAdapter.findUserById(kept.value);
        if (!user) throw usedUp();
        const session = await internalAdapter.createSession(user.id);
        await setSessionCookie(ctx, { session, user });
        return ctx.json({ status: true });
      },
    ),
  },
} satisfies BetterAuthPlugin;
