import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { serverLogPath } from "./server-log";
import { expect } from "./test";

/**
 * Every sign-in link the dev server has printed for an email address, oldest first. A link
 * counts only once the line after it has started, so one still being written is never used.
 */
async function findSignInLinks(email: string): Promise<string[]> {
  const log = await readFile(serverLogPath, "utf8");
  const [, ...afterMarkers] = log.split(`Sign-in link for ${email}:`);
  return afterMarkers.flatMap(
    (text) => /^\s*(\S+\/api\/auth\/magic-link\/verify\S+)\s/.exec(text)?.[1] ?? [],
  );
}

/** The newest link the dev server printed for confirming a change of email to this address. */
export async function findConfirmEmailLink(email: string): Promise<string | undefined> {
  const log = await readFile(serverLogPath, "utf8");
  const [, ...afterMarkers] = log.split(`Confirm-email link for ${email}:`);
  return afterMarkers
    .flatMap((text) => /^\s*(\S+\/api\/auth\/verify-email\S+)\s/.exec(text)?.[1] ?? [])
    .at(-1);
}

export async function findSignInLink(email: string): Promise<string | undefined> {
  return (await findSignInLinks(email)).at(-1);
}

type NewPerson = {
  /** Chosen at the welcome step. A fresh one is made up when left out. */
  username?: string;
  /** First name, then anything after the first space as the last name. */
  name?: string;
  /** False stops at the welcome step, for a test about that step. */
  setUp?: boolean;
};

const WELCOME = "Who are you here?";

/** Fills in the name and username fields, on the welcome step or the account page. */
async function fillProfile(page: Page, username: string, name: string) {
  const [firstName = name, ...rest] = name.split(" ");
  await page.getByLabel("First name").fill(firstName);
  await page.getByLabel("Last name").fill(rest.join(" "));
  await page.getByLabel("Username").fill(username);
}

/**
 * Signs in through the development sign-in link: as a brand-new person, or as the owner of
 * `email` when one is given. Someone new is taken through the welcome step, which asks for a
 * name and a username before anything else is shown.
 */
export async function signIn(page: Page, email?: string, person: NewPerson = {}): Promise<void> {
  const address =
    email ?? `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
  // An address used before already has links in the log; only a new one will work.
  const earlierLinks = (await findSignInLinks(address)).length;
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(address);
  await page.getByRole("button", { name: "Send sign-in link" }).click();

  let links: string[] = [];
  await expect
    .poll(async () => {
      links = await findSignInLinks(address);
      return links.length;
    })
    .toBeGreaterThan(earlierLinks);
  await page.goto(links.at(-1) as string);
  await expect(page).toHaveURL("/");

  const welcome = page.getByRole("heading", { name: WELCOME });
  if (person.setUp === false || !(await welcome.isVisible())) return;
  const username =
    person.username ?? `e2e_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  await fillProfile(page, username, person.name ?? "Test Person");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(welcome).toBeHidden();
}

/** Changes the signed-in person's username and name on the account page. */
export async function chooseUsername(page: Page, username: string, name: string): Promise<void> {
  await page.goto("/account");
  await fillProfile(page, username, name);
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Saved." })).toBeVisible();
}

/**
 * Makes sure titles are in the catalog, then leaves the visitor signed out. A signed-out
 * visitor is shown stored titles only, so a test about one opens its titles as someone first.
 */
export async function storedTitles(page: Page, ...paths: string[]): Promise<void> {
  await signIn(page);
  for (const path of paths) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
  await page.context().clearCookies();
}

/**
 * Goes ahead with something the app asked to confirm, by the word on its button. The question
 * is the topmost dialog: it can open over another one, such as a club's settings.
 */
export async function confirm(page: Page, word: string): Promise<void> {
  await page.getByRole("dialog").last().getByRole("button", { name: word, exact: true }).click();
}
