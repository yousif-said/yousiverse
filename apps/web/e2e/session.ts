import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { serverLogPath } from "./server-log";
import { expect } from "./test";

async function findSignInLinks(email: string): Promise<string[]> {
  const log = await readFile(serverLogPath, "utf8");
  const [, ...afterMarkers] = log.split(`Sign-in link for ${email}:`);
  return afterMarkers.flatMap(
    (text) => /^\s*(\S+\/api\/auth\/magic-link\/verify\S+)\s/.exec(text)?.[1] ?? [],
  );
}

export async function findConfirmEmailLink(email: string): Promise<string | undefined> {
  const log = await readFile(serverLogPath, "utf8");
  const [, ...afterMarkers] = log.split(`Confirm-email link for ${email}:`);
  return afterMarkers
    .flatMap((text) => /^\s*(\S+\/api\/auth\/verify-email\S+)\s/.exec(text)?.[1] ?? [])
    .at(-1);
}

export async function findSignInCode(email: string): Promise<string | undefined> {
  const log = await readFile(serverLogPath, "utf8");
  const [, ...afterMarkers] = log.split(`Sign-in code for ${email}: `);
  return afterMarkers.flatMap((text) => /^(\d{6})\b/.exec(text)?.[1] ?? []).at(-1);
}

export async function findSignInLink(email: string): Promise<string | undefined> {
  return (await findSignInLinks(email)).at(-1);
}

type NewPerson = {
  username?: string;
  name?: string;
  setUp?: boolean;
  privacyChosen?: boolean;
  tour?: boolean;
};

async function skipTour(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const getItem = Storage.prototype.getItem;
    Storage.prototype.getItem = function (key: string) {
      return key.startsWith("yousiverse:tour-seen:") ? "seen" : getItem.call(this, key);
    };
  });
}

const WELCOME = "Who are you here?";

async function fillProfile(page: Page, username: string, name: string) {
  const [firstName = name, ...rest] = name.split(" ");
  await page.getByLabel("First name").fill(firstName);
  await page.getByLabel("Last name").fill(rest.join(" "));
  await page.getByLabel("Username").fill(username);
}

export async function signIn(page: Page, email?: string, person: NewPerson = {}): Promise<void> {
  const address =
    email ?? `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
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
  await expect(page.getByRole("heading", { name: "Choose your picture" })).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Go to Yousiverse" }).click();
  await expect(page.getByRole("button", { name: "Go to Yousiverse" })).toBeHidden();
  if (person.privacyChosen === false) return;
  const chosen = await page.request.post("/api/trpc/profiles.setDefaultVisibility", {
    data: { visibility: "public" },
  });
  expect(chosen.ok()).toBe(true);
}

export async function setDial(page: Page, quartersUnderTen: number): Promise<void> {
  const slider = page.getByRole("slider", { name: "Your rating" });
  await slider.focus();
  await slider.press("End");
  for (let step = 0; step < quartersUnderTen; step++) await slider.press("ArrowLeft");
}

export async function rate(page: Page, quartersUnderTen: number): Promise<void> {
  await setDial(page, quartersUnderTen);
  const stored = page.waitForResponse(/ratings\.save/);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await stored;
}

export async function writeReview(page: Page, body: string, quartersUnderTen = 8): Promise<void> {
  await setDial(page, quartersUnderTen);
  await page.getByLabel("Your review").fill(body);
  await page.getByRole("button", { name: "Post review" }).click();
  await expect(page.getByRole("heading", { name: "Your review", exact: true })).toBeVisible();
}

export async function openReviews(page: Page): Promise<void> {
  await page.getByText(/^\d+ reviews? from other users$/).click();
}

export async function finish(page: Page, word: string, quartersUnderTen = 8): Promise<void> {
  await page.getByRole("button", { name: word, exact: true }).click();
  const dialog = page.getByRole("dialog");
  // The page has a dial of its own, which is the one found until the dialog opens.
  await expect(dialog).toBeVisible();
  await setDial(page, quartersUnderTen);
  const stored = page.waitForResponse(/library\.save/);
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await stored;
  await expect(dialog).toBeHidden();
}

export async function chooseUsername(page: Page, username: string, name: string): Promise<void> {
  await page.goto("/settings");
  await fillProfile(page, username, name);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Profile saved" })).toBeVisible();
}

export async function confirm(page: Page, word: string): Promise<void> {
  await page.getByRole("dialog").last().getByRole("button", { name: word, exact: true }).click();
}
