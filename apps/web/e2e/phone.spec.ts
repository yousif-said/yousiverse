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
  ["People", "/people"],
  ["For us", "/for-us"],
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

  // Escape closes it too, and the profile, settings, help, theme and sign out are in it.
  await menu(page).click();
  await page.keyboard.press("Escape");
  await expect(drawer(page)).toBeHidden();
  await expect(menu(page)).toBeFocused();

  // So does a tap anywhere outside the drawer.
  await menu(page).click();
  await expect(drawer(page)).toBeVisible();
  const screen = page.viewportSize();
  if (!screen) throw new Error("The phone tests need a viewport.");
  await page.mouse.click(screen.width - 12, screen.height / 2);
  await expect(drawer(page)).toBeHidden();
  await expect(menu(page)).toBeFocused();

  await menu(page).click();
  await drawer(page)
    .getByRole("button", { name: /your profile, settings, and more/ })
    .click();
  for (const item of ["Your profile", "Settings", "Help", /Switch to (day|night)/, "Sign out"]) {
    await expect(page.getByRole("menuitem", { name: item })).toBeVisible();
  }
  await page.getByRole("menuitem", { name: "Settings" }).click();
  await expect(page).toHaveURL("/settings");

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
    "/for-us",
    "/creators/person/9340",
    "/calendar",
    "/people",
    "/clubs",
    "/alerts",
    "/import",
    "/settings",
    "/settings/sign-in",
    "/help",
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
