import { db } from "@yousiverse/db";
import { profiles, users } from "@yousiverse/db/schema";
import { appRouter } from "../src/root";
import type { Context } from "../src/trpc";

export const anonymous = appRouter.createCaller({ db, session: null });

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

  const session = { user } as NonNullable<Context["session"]>;
  return { user: { id, name }, caller: appRouter.createCaller({ db, session }) };
}
