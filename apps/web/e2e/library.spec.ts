import type { Page } from "@playwright/test";
import { signIn, storedTitles } from "./session";
import { expect, test } from "./test";

/** Runs a click that changes the library and waits until the server has stored the change. */
async function andSave(page: Page, action: Promise<unknown>) {
  const stored = page.waitForResponse(/library\.(save|remove)/);
  await action;
  await stored;
}

test("asks a signed-out visitor to sign in before adding to a library", async ({ page }) => {
  await storedTitles(page, "/movies/603");
  await page.goto("/movies/603");

  await expect(page.getByText("to add this to your library or a list, and rate it.")).toBeVisible();
  await page.getByRole("main").getByRole("link", { name: "Sign in" }).first().click();
  await expect(page).toHaveURL("/sign-in?next=%2Fmovies%2F603");

  await page.goto("/library");
  await expect(page).toHaveURL("/sign-in?next=%2Flibrary");
});

test("adds titles to the library, filters it, changes a status, and removes a title", async ({
  page,
}) => {
  await signIn(page);

  await page.goto("/library");
  await expect(page.getByRole("heading", { name: "Your library is empty." })).toBeVisible();

  await page.goto("/movies/603");
  await andSave(page, page.getByRole("button", { name: "Want to watch" }).click());
  await expect(page.getByRole("button", { name: "Want to watch" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByRole("group", { name: "In your library" })).toBeVisible();

  await page.goto("/games/113112");
  await andSave(page, page.getByRole("button", { name: "Playing" }).click());
  await expect(page.getByRole("group", { name: "In your library" })).toBeVisible();

  await page
    .getByRole("navigation", { name: "Yours" })
    .getByRole("link", { name: "Library" })
    .click();
  await expect(page).toHaveURL("/library");
  const titles = page.getByRole("main").getByRole("article");
  await expect(titles).toHaveCount(2);
  await expect(
    page
      .getByRole("region", { name: "Want" })
      .getByRole("article")
      .filter({ hasText: "The Matrix" }),
  ).toHaveCount(1);
  await expect(
    page
      .getByRole("region", { name: "In progress" })
      .getByRole("article")
      .filter({ hasText: "Hades" }),
  ).toHaveCount(1);

  await page
    .getByRole("navigation", { name: "Medium" })
    .getByRole("link", { name: /^Games\s*,\s*1$/ })
    .click();
  await expect(page).toHaveURL("/library?type=game");
  await expect(titles).toHaveCount(1);
  await page
    .getByRole("navigation", { name: "Status" })
    .getByRole("link", { name: "Finished", exact: true })
    .click();
  await expect(page).toHaveURL("/library?type=game&status=finished");
  await expect(page.getByText("Nothing here matches these filters.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Show everything" })).toBeVisible();

  await page.goto("/games/113112");
  await expect(page.getByRole("button", { name: "Playing" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await andSave(page, page.getByRole("button", { name: "Finished" }).click());
  const visibility = page.getByRole("button", { name: /^Who can see this in your library: / });
  await expect(visibility).toHaveAccessibleName("Who can see this in your library: Everyone");
  await andSave(page, visibility.click());
  await expect(visibility).toHaveAccessibleName("Who can see this in your library: Friends");
  await andSave(page, visibility.click());
  await expect(visibility).toHaveAccessibleName("Who can see this in your library: Only you");
  await page.goto("/library?status=finished");
  await expect(titles).toHaveCount(1);
  await expect(titles).toContainText("Hades");
  await expect(titles).toContainText("Only you");

  await page.goto("/movies/603");
  await andSave(page, page.getByRole("button", { name: "Remove from library" }).click());
  await expect(page.getByRole("group", { name: "Add to your library" })).toBeVisible();
  await page.goto("/library");
  await expect(titles).toHaveCount(1);
  await expect(titles).toContainText("Hades");
});
