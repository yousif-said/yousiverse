import { expo } from "@better-auth/expo";
import { db } from "@yousiverse/db";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { emailOTP, magicLink } from "better-auth/plugins";
import { env } from "./env";
import { SIGN_IN_LINK_MINUTES, sendNewEmailEmail, sendSignInEmail } from "./sign-in-email";

const google =
  env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
    ? { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET }
    : undefined;

const isProduction = env.NODE_ENV === "production";

const SIGN_IN_LINKS_PER_VISITOR = 10;
const SIGN_IN_LINKS_WINDOW_SECONDS = 60 * 60;
const SESSION_COPY_MINUTES = 5;

const PHONE_APP_SCHEME = "yousiverse://";

export const signInMethods = {
  google: Boolean(google),

  linkIsPrinted: !isProduction,
  linkMinutes: SIGN_IN_LINK_MINUTES,
};
export type SignInMethods = typeof signInMethods;

let newSignInCode: (email: string) => Promise<string>;

const emailSignIn = magicLink({
  expiresIn: SIGN_IN_LINK_MINUTES * 60,

  storeToken: "hashed",
  sendMagicLink: async ({ email, url }) => {
    const code = await newSignInCode(email);
    if (isProduction) return sendSignInEmail(email, url, code);
    console.info(`\nSign-in link for ${email}:\n${url}\nSign-in code for ${email}: ${code}\n`);
  },
});

const emailCode = emailOTP({
  expiresIn: SIGN_IN_LINK_MINUTES * 60,

  storeOTP: "hashed",

  sendVerificationOTP: async () => {},
});

export const auth = betterAuth({
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, { provider: "pg", usePlural: true }),
  socialProviders: { ...(google && { google }) },

  trustedOrigins: [PHONE_APP_SCHEME, ...(isProduction ? [] : ["exp://**"])],
  plugins: [emailSignIn, emailCode, expo()],

  session: { cookieCache: { enabled: true, maxAge: SESSION_COPY_MINUTES * 60 } },

  user: { changeEmail: { enabled: true } },
  emailVerification: {
    sendVerificationEmail: async ({ user, url }) => {
      if (isProduction) return sendNewEmailEmail(user.email, url);
      console.info(`\nConfirm-email link for ${user.email}:\n${url}\n`);
    },
  },

  rateLimit: {
    enabled: isProduction,
    storage: "database",
    customRules: {
      "/sign-in/magic-link": {
        window: SIGN_IN_LINKS_WINDOW_SECONDS,
        max: SIGN_IN_LINKS_PER_VISITOR,
      },
    },
  },
});

newSignInCode = (email) => auth.api.createVerificationOTP({ body: { email, type: "sign-in" } });

export type Session = typeof auth.$Infer.Session;
