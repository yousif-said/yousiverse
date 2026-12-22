import { signIn } from "./session";
import { expect, test } from "./test";

test("shows what is trending and acclaimed, narrowed by medium and genre", async ({ page }) => {
  await signIn(page);
  await page.goto("/library");
  await page.getByRole("navigation").getByRole("link", { name: "Discover" }).click();
  await expect(page).toHaveURL("/discover");
  await expect(page.getByRole("heading", { level: 1, name: "Discover" })).toBeVisible();

  const featured = page.getByRole("region", { name: "Featured" });
  await expect(featured.getByRole("heading").getByRole("link")).toHaveAttribute(
    "href",
    /^\/(movies|tv|games|books)\//,
  );
  await expect(featured.getByRole("link", { name: "View title" })).toHaveCount(0);

  const trending = page.getByRole("region", { name: "Trending" });
  await expect(trending.getByRole("article").first()).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Acclaimed" }).getByRole("article").first(),
  ).toBeVisible();

  await page
    .getByRole("navigation", { name: "Medium" })
    .getByRole("link", { name: "Movies" })
    .click();
  await expect(page).toHaveURL("/discover?type=movie");
  await expect(trending.getByRole("article").first()).toBeVisible();

  await page.getByRole("button", { name: "Filter by genre" }).click();
  await page.getByRole("menuitem", { name: "Science fiction" }).click();
  await expect(page).toHaveURL("/discover?type=movie&genre=science-fiction");
  await expect(page.getByRole("button", { name: "Filter by genre" })).toContainText(
    "Science fiction",
  );
  await expect(trending.getByRole("article").first()).toBeVisible();
});

test("a title's page lists more like it", async ({ page }) => {
  await signIn(page);
  await page.goto("/movies/603");
  await page.getByRole("link", { name: "Related", exact: true }).click();
  await expect(page).toHaveURL("/movies/603?tab=related");
  const alike = page.getByRole("region", { name: "More like this" });
  await expect(alike.getByRole("article").first()).toBeVisible();
  await expect(alike.getByRole("link", { name: "The Matrix", exact: true })).toHaveCount(0);
});
