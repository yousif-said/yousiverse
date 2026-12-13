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
  ["Discover", "/discover"],
  ["Calendar", "/calendar"],
  ["People", "/people"],
  ["For us", "/for-us"],
  ["Clubs", "/clubs"],
  ["Notifications", "/notifications"],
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
    "/lists",
    "/youniverses",
    "/recommendations",
    "/discover",
    "/for-us",
    "/creators/person/9340",
    "/calendar",
    "/people",
    "/clubs",
    "/notifications",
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

test("keeps a tall dialog's parts whole on a short screen, and scrolls it", async ({ page }) => {
  // An in-app browser on a phone leaves little height: the picture dialog is taller than this.
  await page.setViewportSize({ width: 390, height: 560 });
  await signIn(page);
  await page.goto("/settings");
  await page.getByRole("button", { name: "Change picture" }).click();
  const dialog = page.getByRole("dialog", { name: "Your picture" });

  // The tabs keep their height instead of being squeezed to a line.
  const tabs = await dialog.getByRole("group", { name: "Kind of picture" }).boundingBox();
  expect(tabs?.height).toBeGreaterThan(30);

  // The buttons come after the choices, never over them.
  const save = dialog.getByRole("button", { name: "Save picture" });
  await save.scrollIntoViewIfNeeded();
  const [choices, button] = await Promise.all([
    dialog.locator(".picker__panel").boundingBox(),
    save.boundingBox(),
  ]);
  expect(button?.y).toBeGreaterThanOrEqual((choices?.y ?? 0) + (choices?.height ?? 0));
});

test("keeps the search palette's rows above a phone's keyboard", async ({ page }) => {
  await signIn(page);
  await page.getByRole("button", { name: "Search" }).first().click();
  const palette = page.getByRole("dialog", { name: "Search" });
  await palette.getByRole("combobox", { name: "Search" }).fill("hades");
  await expect(palette.getByRole("option").nth(6)).toBeAttached();

  // A keyboard leaves about this much of the screen to see.
  const seen = 340;
  await page.setViewportSize({ width: page.viewportSize()?.width ?? 390, height: seen });
  await expect
    .poll(async () => {
      const box = await palette.boundingBox();
      return (box?.y ?? 0) + (box?.height ?? 0);
    })
    .toBeLessThanOrEqual(seen);

  // Every row can still be reached, by scrolling the list inside what can be seen.
  const last = palette.getByRole("option").last();
  await last.scrollIntoViewIfNeeded();
  const row = await last.boundingBox();
  expect((row?.y ?? 0) + (row?.height ?? 0)).toBeLessThanOrEqual(seen);
});
