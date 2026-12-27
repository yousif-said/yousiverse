import { auth, CLOSED_ROUTES } from "@yousiverse/auth";
import { db } from "@yousiverse/db";
import { users, verifications } from "@yousiverse/db/schema";
import { beforeEach, describe, expect, it, vi } from "vitest";

const ORIGIN = "http://localhost:3000";

const post = (path: string, body: object, cookie = "") =>
  auth.handler(
    new Request(`${ORIGIN}/api/auth${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: ORIGIN, Cookie: cookie },
      body: JSON.stringify(body),
    }),
  );

const printed = (log: { mock: { calls: unknown[][] } }, pattern: RegExp) =>
  log.mock.calls
    .map(([line]) => pattern.exec(String(line))?.[1])
    .filter(Boolean)
    .at(-1) ?? "";

describe("signing in", () => {
  beforeEach(async () => {
    vi.restoreAllMocks();
    await db.delete(users);
    await db.delete(verifications);
  });

  it("answers nothing at the routes the app never uses", async () => {
    for (const route of CLOSED_ROUTES) {
      const response = await post(route, { email: "ada@example.com", type: "sign-in", name: "x" });
      expect(response.status, route).toBe(404);
    }
    expect(await db.$count(verifications)).toBe(0);
  });

  it("signs in with the emailed code, and tells the old address when the email changes", async () => {
    const log = vi.spyOn(console, "info").mockImplementation(() => {});
    await post("/sign-in/magic-link", { email: "ada@example.com" });
    const otp = printed(log, /Sign-in code for ada@example.com: (\d{6})/);

    const signedIn = await post("/sign-in/email-otp", { email: "ada@example.com", otp });
    expect(signedIn.status).toBe(200);
    const cookie = signedIn.headers
      .getSetCookie()
      .map((each) => each.split(";")[0])
      .join("; ");

    await post("/change-email", { newEmail: "ada@new.example.com" }, cookie);
    const link = printed(log, /Confirm-email link for ada@new.example.com:\n(\S+)/);
    await auth.handler(new Request(link, { headers: { Cookie: cookie } }));

    expect(await db.select({ email: users.email }).from(users)).toEqual([
      { email: "ada@new.example.com" },
    ]);
    expect(printed(log, /Email changed from (\S+) to ada@new.example.com/)).toBe("ada@example.com");
  });
});
