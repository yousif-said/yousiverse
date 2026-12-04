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

/** The newest sign-in code the dev server printed for this address. */
export async function findSignInCode(email: string): Promise<string | undefined> {
  const log = await readFile(serverLogPath, "utf8");
  const [, ...afterMarkers] = log.split(`Sign-in code for ${email}: `);
  return afterMarkers.flatMap((text) => /^(\d{6})\b/.exec(text)?.[1] ?? []).at(-1);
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
  /**
   * False leaves them still to be asked who sees what they add, for a test about that question.
   * Everyone else has answered "everyone" already, so their first save goes straight through.
   */
  privacyChosen?: boolean;
  /** True lets the tour open by itself on Home, for a test about it. Everyone else has seen it. */
  tour?: boolean;
};

/**
 * Makes this browser answer that the tour has been seen, whoever signs in. The app keeps that per
 * person in the browser's storage, under a key the test cannot know before the account exists.
 */
async function skipTour(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const getItem = Storage.prototype.getItem;
    Storage.prototype.getItem = function (key: string) {
      return key.startsWith("yousiverse:tour-seen:") ? "seen" : getItem.call(this, key);
    };
  });
}

const WELCOME = "Who are you here?";

/** Fills in the name and username fields, on the welcome step or in Settings. */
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
  if (!person.tour) await skipTour(page);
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
  await page.getByRole("button", { name: "Go to Yousiverse" }).click();
  await expect(page.getByRole("button", { name: "Go to Yousiverse" })).toBeHidden();
  if (person.privacyChosen === false) return;
  const chosen = await page.request.post("/api/trpc/profiles.setDefaultVisibility", {
    data: { visibility: "public" },
  });
  expect(chosen.ok()).toBe(true);
}

/** Moves the rating dial with the keyboard to so many quarter points under 10. Saves nothing. */
export async function setDial(page: Page, quartersUnderTen: number): Promise<void> {
  const slider = page.getByRole("slider", { name: "Your rating" });
  await slider.focus();
  await slider.press("End");
  for (let step = 0; step < quartersUnderTen; step++) await slider.press("ArrowLeft");
}

/** Rates what the open page is about: sets the dial, then presses Save. */
export async function rate(page: Page, quartersUnderTen: number): Promise<void> {
  await setDial(page, quartersUnderTen);
  const stored = page.waitForResponse(/ratings\.save/);
  await page.getByRole("button", { name: "Save rating" }).click();
  await stored;
}

/** Reviews what the open page is about: a review needs a rating, so it sets the dial first. */
export async function writeReview(page: Page, body: string, quartersUnderTen = 8): Promise<void> {
  await setDial(page, quartersUnderTen);
  await page.getByLabel("Your review").fill(body);
  await page.getByRole("button", { name: "Post review" }).click();
  await expect(page.getByRole("heading", { name: "Your review", exact: true })).toBeVisible();
}

/** Opens everyone else's reviews, which are closed to begin with. */
export async function openReviews(page: Page): Promise<void> {
  await page.getByText(/^\d+ reviews? from other people$/).click();
}

/**
 * Finishes the title on the open page: presses its finished status (by its word, such as
 * "Watched"), gives the rating the dialog asks for, and saves.
 */
export async function finish(page: Page, word: string, quartersUnderTen = 8): Promise<void> {
  await page.getByRole("button", { name: word, exact: true }).click();
  const dialog = page.getByRole("dialog");
  await setDial(page, quartersUnderTen);
  const stored = page.waitForResponse(/library\.save/);
  await dialog.getByRole("button", { name: /^Save and mark as/ }).click();
  await stored;
  await expect(dialog).toBeHidden();
}

/** Changes the signed-in person's username and name in Settings. */
export async function chooseUsername(page: Page, username: string, name: string): Promise<void> {
  await page.goto("/settings");
  await fillProfile(page, username, name);
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Saved." })).toBeVisible();
}

/**
 * Goes ahead with something the app asked to confirm, by the word on its button. The question
 * is the topmost dialog: it can open over another one, such as a club's settings.
 */
export async function confirm(page: Page, word: string): Promise<void> {
  await page.getByRole("dialog").last().getByRole("button", { name: word, exact: true }).click();
}
