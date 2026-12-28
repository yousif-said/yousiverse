import type { Locator, Page } from "@playwright/test";
import { finish, signIn } from "./session";
import { expect, test } from "./test";

const menu = (page: Page) => page.getByRole("button", { name: "Open menu" });
const drawer = (page: Page) => page.getByRole("complementary");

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

  await drawer(page).getByRole("link", { name: "Library", exact: true }).click();
  await expect(page).toHaveURL("/library");
  await expect(drawer(page)).toBeHidden();

  await menu(page).click();
  await page.keyboard.press("Escape");
  await expect(drawer(page)).toBeHidden();
  await expect(menu(page)).toBeFocused();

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

  await page.getByRole("banner").getByRole("button", { name: "Search" }).click();
  await expect(page.getByRole("dialog", { name: "Search" })).toBeVisible();
});

test("fits every main page on a phone without scrolling sideways", async ({ page }) => {
  await page.goto("/sign-in");
  const logoBox = await page.locator(".door .brand .logo").boundingBox();
  expect(logoBox?.width ?? 0).toBeGreaterThanOrEqual(48);
  expect(logoBox?.height ?? 0).toBeGreaterThanOrEqual(48);
  const signInOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(signInOverflow, "/sign-in is wider than the screen").toBeLessThanOrEqual(0);

  await signIn(page);
  await page.goto("/movies/603");
  await expect(page.getByRole("heading", { level: 1, name: "The Matrix" })).toBeVisible();

  const pages = [
    "/",
    "/library",
    "/lists",
    "/youniverses",
    "/recommendations",
    "/recommendations/hidden",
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
    "/tv/95396?tab=episodes",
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

test("finishes and rates a movie on a phone, and finds it in the library", async ({ page }) => {
  await signIn(page);
  await page.goto("/movies/603");
  await finish(page, "Watched");
  await page.reload();
  await expect(page.getByRole("slider", { name: "Your rating" })).toHaveAttribute(
    "aria-valuetext",
    "8 out of 10",
  );
  await page.goto("/library");
  await expect(page.getByRole("main").getByText("The Matrix").first()).toBeVisible();
});

test("keeps a tall dialog's parts whole on a short screen, and scrolls it", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 560 });
  await signIn(page);
  await page.goto("/settings");
  await page.getByRole("button", { name: "Change picture" }).click();
  const dialog = page.getByRole("dialog", { name: "Your picture" });

  const tabs = await dialog.getByRole("group", { name: "Kind of picture" }).boundingBox();
  expect(tabs?.height).toBeGreaterThan(30);

  const save = dialog.getByRole("button", { name: "Save", exact: true });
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
  await palette.getByRole("button", { name: "All titles" }).click();
  await palette.getByRole("combobox", { name: "Search" }).fill("hades");
  await expect(palette.getByRole("option").nth(6)).toBeAttached();

  const seen = 340;
  await page.setViewportSize({ width: page.viewportSize()?.width ?? 390, height: seen });
  await expect
    .poll(async () => {
      const box = await palette.boundingBox();
      return (box?.y ?? 0) + (box?.height ?? 0);
    })
    .toBeLessThanOrEqual(seen);

  const last = palette.getByRole("option").last();
  await last.scrollIntoViewIfNeeded();
  const row = await last.boundingBox();
  expect((row?.y ?? 0) + (row?.height ?? 0)).toBeLessThanOrEqual(seen);
});

/** Moves one finger across the screen, which only Chromium lets a test do. */
async function drag(page: Page, from: { x: number; y: number }, by: { x: number; y: number }) {
  const touch = await page.context().newCDPSession(page);
  const at = (part: number) => [{ x: from.x + by.x * part, y: from.y + by.y * part }];
  await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(0) });
  for (let step = 1; step <= 10; step++) {
    await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(step / 10) });
  }
  await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

async function middleOf(target: Locator) {
  await target.evaluate((element) => element.scrollIntoView({ block: "center" }));
  const box = await target.boundingBox();
  if (!box) throw new Error("There is nothing to touch.");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test("leaves the sign-in page free to scroll after signing out from the menu", async ({ page }) => {
  await signIn(page);
  await page.goto("/library");
  await menu(page).click();
  await drawer(page)
    .getByRole("button", { name: /your profile, settings, and more/ })
    .click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page.getByLabel("Email")).toBeVisible();
  await expect(page.locator("body")).not.toHaveAttribute("data-nav-open");
  await expect(page.locator("#main")).not.toHaveAttribute("inert");
  await expect(page.locator("body")).not.toHaveCSS("overflow-y", "hidden");
});

test("scrolls past the rating dial without rating, and rates with a finger across it", async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "Only Chromium lets a test move a finger.");
  await signIn(page);
  await page.goto("/movies/603");
  const dial = page.getByRole("slider", { name: "Your rating" });
  await expect(dial).toHaveAttribute("aria-valuetext", "Not rated");
  const top = () => page.evaluate(() => window.scrollY);

  const start = await middleOf(dial);
  const before = await top();
  await drag(page, start, { x: 4, y: -160 });
  await expect.poll(top).toBeGreaterThan(before + 50);
  await expect(dial).toHaveAttribute("aria-valuetext", "Not rated");

  await drag(page, await middleOf(dial), { x: 80, y: 6 });
  await expect(dial).toHaveAttribute("aria-valuetext", /out of 10/);
});

test("turns the featured titles with a swipe", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "Only Chromium lets a test move a finger.");
  await signIn(page);
  await page.goto("/discover");
  const deck = page.getByRole("region", { name: "Featured today" });
  const slide = deck.getByRole("group", { name: /^\d+ of \d+$/ });
  await expect(slide).toHaveAccessibleName(/^1 of/);
  await drag(page, await middleOf(deck), { x: -140, y: 5 });
  await expect(slide).toHaveAccessibleName(/^2 of/);
  await drag(page, await middleOf(deck), { x: 140, y: 5 });
  await expect(slide).toHaveAccessibleName(/^1 of/);
});

test("opens a movie from its picture behind the best match", async ({ page }) => {
  await signIn(page);
  await page.goto("/search?q=matrix");
  const best = page.locator(".spot-deck").getByRole("group", { name: /^1 of/ });
  await expect(best.getByRole("heading", { name: "The Matrix", exact: true })).toBeVisible();
  const picture = await best.locator(".spot__pic").boundingBox();
  if (!picture) throw new Error("The best match has no picture.");
  await page.touchscreen.tap(picture.x + picture.width - 30, picture.y + 40);
  await expect(page).toHaveURL("/movies/603");
});

test("keeps every row of choices on one line that only moves sideways", async ({ page }) => {
  await signIn(page);
  await page.goto("/movies/603");
  await finish(page, "Watched");
  await page.reload();
  for (const path of ["/library", "/recommendations", "/discover", "/calendar", "/search"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeAttached();
    const loose = await page
      .locator(".seg, .tabs, .choose--media")
      .evaluateAll((rows) =>
        rows
          .filter(
            (row) =>
              getComputedStyle(row).overflowY !== "hidden" ||
              new Set(
                [...row.children].map((child) => Math.round(child.getBoundingClientRect().top)),
              ).size > 1,
          )
          .map((row) => row.className),
      );
    expect(loose, `${path} has a row that wraps or moves up and down`).toEqual([]);
  }
});

test("a medium on a profile leads down to the library under it", async ({ page }) => {
  const username = `boxes_${Date.now().toString(36)}`;
  await signIn(page, undefined, { username, name: "Box Presser" });
  await page.goto("/movies/603");
  await finish(page, "Watched");
  await page.reload();
  await page.goto(`/u/${username}`);
  await page
    .getByRole("link", { name: /^Movies/ })
    .first()
    .click();
  await expect(page).toHaveURL(/#library$/);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
});

test("opens the search for users with its box in sight", async ({ page }) => {
  await signIn(page);
  const inSight = async () => {
    const box = page.getByRole("searchbox", { name: "Search users" });
    await expect(box).toBeFocused();
    await expect(page.getByRole("heading", { name: "People", level: 1 })).toBeInViewport();
    await expect(box).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  };

  await page.goto("/search");
  await page.getByRole("button", { name: "Users" }).tap();
  await expect(page).toHaveURL(/\/people/);
  await inSight();

  await page.goto("/discover");
  await page.evaluate(() => window.scrollTo(0, 600));
  await page.getByRole("button", { name: "Search", exact: true }).first().tap();
  await page.getByRole("dialog").getByRole("button", { name: "Users" }).tap();
  await expect(page).toHaveURL(/\/people/);
  await inSight();
});

test("keeps the tour's drawings clear of its close button", async ({ page }) => {
  await signIn(page);
  await page.getByRole("button", { name: "Take the tour" }).tap();
  const tour = page.getByRole("dialog", { name: "Tour of Yousiverse" });
  const next = tour.getByRole("button", { name: "Next" });
  for (let step = 1; ; step++) {
    const covered = await tour.evaluate((dialog) => {
      const close = dialog.querySelector(".tour__close")?.getBoundingClientRect();
      const drawing = dialog.querySelector(".fig");
      if (!close || !drawing) throw new Error("The tour has no close button or no drawing.");
      const drawn: (Element | Range)[] = [...drawing.querySelectorAll(".art")];
      const words = document.createTreeWalker(drawing, NodeFilter.SHOW_TEXT);
      while (words.nextNode()) {
        const range = document.createRange();
        range.selectNodeContents(words.currentNode);
        drawn.push(range);
      }
      return drawn
        .filter((part) => {
          const box = part.getBoundingClientRect();
          return (
            box.right > close.left &&
            box.left < close.right &&
            box.bottom > close.top &&
            box.top < close.bottom
          );
        })
        .map((part) => (part instanceof Range ? part.toString() : part.textContent));
    });
    expect.soft(covered, `step ${step} has something under the close button`).toEqual([]);
    if (!(await next.isVisible())) break;
    await next.tap();
  }
});
