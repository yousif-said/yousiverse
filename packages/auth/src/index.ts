import { expo } from "@better-auth/expo";
import { db } from "@yousiverse/db";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { emailOTP, magicLink } from "better-auth/plugins";
import { z } from "zod";
import { env } from "./env";
import { fromApp } from "./from-app";
import {
  SIGN_IN_LINK_MINUTES,
  sendEmailChangedNotice,
  sendNewEmailEmail,
  sendSignInEmail,
} from "./sign-in-email";

const google =
  env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
    ? { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET }
    : undefined;

const isProduction = env.NODE_ENV === "production";

const SIGN_IN_LINKS_PER_VISITOR = 10;
const SIGN_IN_LINKS_WINDOW_SECONDS = 60 * 60;
const SESSION_COPY_MINUTES = 5;
const PHONE_APP_SCHEME = "yousiverse://";

// Routes Better Auth adds that the app never uses. Left open, they would make codes and send emails
// around the limits, or set a name the welcome step would refuse.
export const CLOSED_ROUTES = [
  "/email-otp/send-verification-otp",
  "/email-otp/check-verification-otp",
  "/email-otp/verify-email",
  "/email-otp/request-password-reset",
  "/email-otp/reset-password",
  "/email-otp/request-email-change",
  "/email-otp/change-email",
  "/forget-password/email-otp",
  "/send-verification-email",
  "/update-user",
];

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
    if (isProduction) return sendSignInEmail(email, url, () => newSignInCode(email));
    const code = await newSignInCode(email);
    console.info(`\nSign-in link for ${email}:\n${url}\nSign-in code for ${email}: ${code}\n`);
  },
});

const emailCode = emailOTP({
  expiresIn: SIGN_IN_LINK_MINUTES * 60,
  storeOTP: "hashed",
  sendVerificationOTP: async () => {},
});

const changeOfEmail = z.object({ email: z.email(), updateTo: z.email() });

/** Better Auth has checked the link's token by the time it says the email changed. */
function oldEmailIn(request: Request | undefined): string | undefined {
  const token = request && new URL(request.url).searchParams.get("token");
  const payload = token?.split(".")[1];
  if (!payload) return undefined;
  const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  return changeOfEmail.safeParse(claims).data?.email;
}

export const auth = betterAuth({
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, { provider: "pg", usePlural: true }),
  socialProviders: { ...(google && { google }) },
  trustedOrigins: [PHONE_APP_SCHEME, ...(isProduction ? [] : ["exp://**"])],
  plugins: [emailSignIn, emailCode, fromApp, expo()],
  disabledPaths: CLOSED_ROUTES,
  session: { cookieCache: { enabled: true, maxAge: SESSION_COPY_MINUTES * 60 } },
  user: { changeEmail: { enabled: true } },
  emailVerification: {
    sendVerificationEmail: async ({ user, url }) => {
      if (isProduction) return sendNewEmailEmail(user.id, user.email, url);
      console.info(`\nConfirm-email link for ${user.email}:\n${url}\n`);
    },
    afterEmailVerification: async (user, request) => {
      const oldEmail = oldEmailIn(request);
      if (!oldEmail) return;
      if (isProduction) {
        return sendEmailChangedNotice(oldEmail, user.email, `${env.BETTER_AUTH_URL}/privacy`);
      }
      console.info(`\nEmail changed from ${oldEmail} to ${user.email}\n`);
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
