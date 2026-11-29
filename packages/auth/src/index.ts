import { db } from "@yousiverse/db";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { magicLink } from "better-auth/plugins";
import { env } from "./env";
import { SIGN_IN_LINK_MINUTES, sendNewEmailEmail, sendSignInEmail } from "./sign-in-email";

const google =
  env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
    ? { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET }
    : undefined;

const isProduction = env.NODE_ENV === "production";

/** How many sign-in links one visitor (one IP address) may ask for in an hour, for any addresses. */
const SIGN_IN_LINKS_PER_VISITOR = 10;
const SIGN_IN_LINKS_WINDOW_SECONDS = 60 * 60;

export const signInMethods = {
  google: Boolean(google),
  // Outside production a sign-in link is printed to the server terminal instead of emailed, so
  // development and tests need no inbox and send nothing.
  linkIsPrinted: !isProduction,
  linkMinutes: SIGN_IN_LINK_MINUTES,
};
export type SignInMethods = typeof signInMethods;

const emailSignIn = magicLink({
  expiresIn: SIGN_IN_LINK_MINUTES * 60,
  // Only a hash of each link's token is kept, so reading the database does not yield a link.
  storeToken: "hashed",
  sendMagicLink: async ({ email, url }) => {
    if (isProduction) return sendSignInEmail(email, url);
    console.info(`\nSign-in link for ${email}:\n${url}\n`);
  },
});

export const auth = betterAuth({
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, { provider: "pg", usePlural: true }),
  socialProviders: { ...(google && { google }) },
  plugins: [emailSignIn],
  // A person changes their email by confirming a link sent to the new address. Nothing changes
  // until they do, and nobody is emailed to verify an address at any other time.
  user: { changeEmail: { enabled: true } },
  emailVerification: {
    sendVerificationEmail: async ({ user, url }) => {
      if (isProduction) return sendNewEmailEmail(user.email, url);
      console.info(`\nConfirm-email link for ${user.email}:\n${url}\n`);
    },
  },
  // Counted in Postgres: each request can land on a different server, which has no memory of
  // the others. Off outside production, where tests sign in many times from one address.
  rateLimit: {
    enabled: isProduction,
    storage: "database",
    customRules: {
      // Each link asked for is an email out of a small daily allowance (see `packages/email`).
      "/sign-in/magic-link": {
        window: SIGN_IN_LINKS_WINDOW_SECONDS,
        max: SIGN_IN_LINKS_PER_VISITOR,
      },
    },
  },
});

export type Session = typeof auth.$Infer.Session;
