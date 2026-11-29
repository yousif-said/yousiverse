import { db } from "@yousiverse/db";
import { profiles, users } from "@yousiverse/db/schema";
import { appRouter } from "../src/root";
import type { Context } from "../src/trpc";

export const anonymous = appRouter.createCaller({ db, session: null });

/**
 * Someone signed in who has no row of their own: for procedures that only ask whether the
 * caller is signed in, such as the ones that may fetch a title from its provider.
 */
export const signedIn = appRouter.createCaller({
  db,
  session: {
    user: {
      id: "user-visitor",
      name: "Visitor",
      email: "visitor@example.com",
      emailVerified: true,
    },
  } as NonNullable<Context["session"]>,
});

/**
 * Creates a user and returns an API caller signed in as them. Their username is their name in
 * lowercase, unless `username: false` leaves them without a profile. `emailVerified: false`
 * makes them someone whose email address was never confirmed.
 */
export async function signedInAs(
  name: string,
  options: { username?: false; emailVerified?: false } = {},
) {
  const id = `user-${name.toLowerCase()}`;
  const email = `${name.toLowerCase()}@example.com`;
  const emailVerified = options.emailVerified !== false;
  const [user] = await db.insert(users).values({ id, name, email, emailVerified }).returning();
  if (options.username !== false) {
    const [firstName = name, ...rest] = name.split(" ");
    await db.insert(profiles).values({
      userId: id,
      username: name.toLowerCase(),
      firstName,
      lastName: rest.join(" ") || null,
    });
  }
  // The API reads only `session.user`; the rest of Better Auth's session is not needed here.
  const session = { user } as NonNullable<Context["session"]>;
  return { user: { id, name }, caller: appRouter.createCaller({ db, session }) };
}
