import { auth, CLOSED_ROUTES } from "@yousiverse/auth";
import { db } from "@yousiverse/db";
import { sessions, users, verifications } from "@yousiverse/db/schema";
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

const cookiesFrom = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((each) => each.split(";")[0])
    .join("; ");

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
    const cookie = cookiesFrom(signedIn);

    await post("/change-email", { newEmail: "ada@new.example.com" }, cookie);
    const link = printed(log, /Confirm-email link for ada@new.example.com:\n(\S+)/);
    await auth.handler(new Request(link, { headers: { Cookie: cookie } }));

    expect(await db.select({ email: users.email }).from(users)).toEqual([
      { email: "ada@new.example.com" },
    ]);
    expect(printed(log, /Email changed from (\S+) to ada@new.example.com/)).toBe("ada@example.com");
  });

  describe("on the website, from the phone app", () => {
    async function onThePhone() {
      const log = vi.spyOn(console, "info").mockImplementation(() => {});
      await post("/sign-in/magic-link", { email: "ada@example.com" });
      const otp = printed(log, /Sign-in code for ada@example.com: (\d{6})/);
      return cookiesFrom(await post("/sign-in/email-otp", { email: "ada@example.com", otp }));
    }

    async function tokenFor(cookie: string): Promise<string> {
      const started = await post("/from-app/start", {}, cookie);
      expect(started.status).toBe(200);
      return (await started.json()).token;
    }

    it("trades a token, once, for a session of the website's own", async () => {
      const phone = await onThePhone();
      const token = await tokenFor(phone);
      expect(JSON.stringify(await db.select().from(verifications))).not.toContain(token);

      const seen = await post("/from-app/look", { token });
      expect(await seen.json()).toEqual({ username: null, signedIn: false });
      const seenOnPhone = await post("/from-app/look", { token }, phone);
      expect(await seenOnPhone.json()).toMatchObject({ signedIn: true });

      const website = cookiesFrom(await post("/from-app/finish", { token }));
      expect(await db.$count(sessions)).toBe(2);
      expect((await post("/from-app/finish", { token })).status).toBe(404);
      expect((await post("/from-app/look", { token })).status).toBe(404);

      await post("/sign-out", {}, website);
      expect(await db.$count(sessions)).toBe(1);
      await tokenFor(phone);
    });

    it("gives no token to someone signed out, and refuses one that is old or made up", async () => {
      expect((await post("/from-app/start", {})).status).toBe(401);

      const token = await tokenFor(await onThePhone());
      await db.update(verifications).set({ expiresAt: new Date(Date.now() - 1000) });
      for (const wrong of [token, "made-up"]) {
        expect((await post("/from-app/look", { token: wrong })).status).toBe(404);
        const finished = await post("/from-app/finish", { token: wrong });
        expect(finished.status).toBe(404);
        expect(finished.headers.getSetCookie()).toEqual([]);
      }
      expect(await db.$count(sessions)).toBe(1);
    });
  });
});
