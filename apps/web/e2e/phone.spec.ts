import type { Page } from "@playwright/test";
import { signIn } from "./session";
import { expect, test } from "./test";

const menu = (page: Page) => page.getByRole("button", { name: "Open menu" });
const drawer = (page: Page) => page.getByRole("complementary");

/** Every place a signed-in person can go, by the name the menu gives it. */
const PLACES = [
  ["Home", "/"],
  ["Library", "/library"],
  ["Lists", "/lists"],
  ["Youniverses", "/youniverses"],
  ["For you", "/recommendations"],
  ["Calendar", "/calendar"],
  ["Feed", "/feed"],
  ["People", "/people"],
  ["Clubs", "/clubs"],
  ["Alerts", "/alerts"],
  ["Import", "/import"],
] as const;

test("reaches every place from the menu on a phone", async ({ page }) => {
  await signIn(page);
  await expect(drawer(page)).toBeHidden();

  await menu(page).click();
  for (const [name, href] of PLACES) {
    await expect(drawer(page).getByRole("link", { name, exact: true })).toHaveAttribute(
      "href",
      href,
    );
  }

  // Choosing a place goes there and closes the menu.
  await drawer(page).getByRole("link", { name: "Library", exact: true }).click();
  await expect(page).toHaveURL("/library");
  await expect(drawer(page)).toBeHidden();

  // Escape closes it too, and the profile, account, theme and sign out are in it.
  await menu(page).click();
  await page.keyboard.press("Escape");
  await expect(drawer(page)).toBeHidden();
  await menu(page).click();
  await drawer(page)
    .getByRole("button", { name: /your profile, account, and more/ })
    .click();
  for (const item of ["Your profile", "Account", /Switch to (day|night)/, "Sign out"]) {
    await expect(page.getByRole("menuitem", { name: item })).toBeVisible();
  }
  await page.getByRole("menuitem", { name: "Account" }).click();
  await expect(page).toHaveURL("/account");

  // Search has its own button beside the menu.
  await page.getByRole("banner").getByRole("button", { name: "Search" }).click();
  await expect(page.getByRole("dialog", { name: "Search" })).toBeVisible();
});

test("fits every main page on a phone without scrolling sideways", async ({ page }) => {
  await signIn(page);
  await page.goto("/movies/603");
  await expect(page.getByRole("heading", { level: 1, name: "The Matrix" })).toBeVisible();

  const pages = [
    "/",
    "/library",
    "/library?view=board",
    "/lists",
    "/youniverses",
    "/recommendations",
    "/calendar",
    "/feed",
    "/people",
    "/clubs",
    "/alerts",
    "/import",
    "/account",
    "/account/sign-in",
    "/search?q=matrix",
    "/movies/603",
    "/tv/95396",
  ];
  for (const path of pages) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeAttached();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `${path} is wider than the screen`).toBeLessThanOrEqual(0);
  }
});

test("lets a visitor look around from the front door on a phone", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Browse without an account" }).click();
  await expect(page).toHaveURL("/calendar");

  await menu(page).click();
  for (const name of ["Home", "Youniverses", "Calendar", "Clubs", "Sign in"]) {
    await expect(drawer(page).getByRole("link", { name, exact: true })).toBeVisible();
  }
  await expect(drawer(page).getByRole("link", { name: "Library", exact: true })).toHaveCount(0);
});
