import type { Page } from "@playwright/test";
import { finish, signIn } from "./session";
import { expect, test } from "./test";

/** Runs a click that changes the library and waits until the server has stored the change. */
async function andSave(page: Page, action: Promise<unknown>) {
  const stored = page.waitForResponse(/library\.(save|remove)/);
  await action;
  await stored;
}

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

  // Only the movie is science fiction.
  await page.getByRole("button", { name: "Filter by genre" }).click();
  await page.getByRole("menuitem", { name: "Science fiction" }).click();
  await expect(page).toHaveURL("/library?genre=science-fiction");
  await expect(titles).toHaveCount(1);
  await expect(titles).toContainText("The Matrix");
  await page.goto("/library");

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
  // Finishing asks for the rating that finishes it.
  await finish(page, "Finished");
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

test("moves a title to another status, and removes it, from its menu on the shelf", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/movies/603");
  await andSave(page, page.getByRole("button", { name: "Want to watch" }).click());

  await page.goto("/library");
  const matrixIn = (shelf: string) =>
    page
      .getByRole("region", { name: shelf })
      .getByRole("article")
      .filter({ hasText: "The Matrix" });
  await expect(matrixIn("Want")).toHaveCount(1);

  await page.getByRole("button", { name: "Move The Matrix" }).click();
  await andSave(page, page.getByRole("menuitemradio", { name: "Watching" }).click());
  await expect(matrixIn("In progress")).toHaveCount(1);
  await expect(matrixIn("Want")).toHaveCount(0);

  // Finishing still asks for the rating that finishes it.
  await page.getByRole("button", { name: "Move The Matrix" }).click();
  await page.getByRole("menuitemradio", { name: "Watched" }).click();
  await expect(page.getByRole("dialog")).toContainText("The Matrix");
  await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
  await expect(matrixIn("In progress")).toHaveCount(1);

  await page.getByRole("button", { name: "Move The Matrix" }).click();
  await andSave(page, page.getByRole("menuitem", { name: "Remove from library" }).click());
  await expect(page.getByRole("heading", { name: "Your library is empty." })).toBeVisible();
});
