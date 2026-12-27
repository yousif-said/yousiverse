import { confirm, signIn } from "./session";
import { expect, test } from "./test";

const REVIEWER = "e2e-reviewer@example.com";
const LINK = "The Matrix Reloaded (movie) is a sequel to The Matrix (movie)";

test("hides the review page from people who are not reviewers", async ({ page }) => {
  await signIn(page);

  expect((await page.goto("/admin/links"))?.status()).toBe(404);
  expect((await page.goto("/admin"))?.status()).toBe(404);
  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Moderation", exact: true })).toHaveCount(0);
});

test("a reviewer links two titles, which then point at each other, and removes the link", async ({
  page,
}) => {
  await signIn(page, REVIEWER);
  await page.getByRole("link", { name: /^Moderation/ }).click();
  await expect(page).toHaveURL("/admin");
  await page.getByRole("link", { name: /Check Youniverse links/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Youniverse links" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Look for suggestions" })).toBeVisible();

  await page.getByRole("link", { name: "Verified" }).click();
  const verified = page.getByRole("region", { name: "Recently verified" });
  await expect(verified).toBeVisible();
  const leftover = verified.getByRole("button", { name: `Remove link: ${LINK}` });
  if (await leftover.isVisible()) {
    await leftover.click();
    await confirm(page, "Remove");
    await expect(leftover).toHaveCount(0);
  }

  await page.getByRole("link", { name: "Link two titles" }).click();
  const form = page.getByRole("region", { name: "Link two titles yourself" });
  await form.getByLabel("First title URL").fill("http://localhost:3000/movies/604");
  await form.getByLabel("Second title URL").fill("/movies/603");
  await form.getByRole("radio", { name: "The first title is a sequel to the second" }).check();
  await form.getByRole("button", { name: "Link titles" }).click();
  await expect(form.getByRole("status")).toContainText("Linked.");
  await form.getByLabel("First title URL").fill("/movies/603");
  await form.getByLabel("Second title URL").fill("/movies/604");
  await form.getByRole("button", { name: "Link titles" }).click();
  await expect(form.getByRole("alert")).toHaveText("These titles are already linked");

  await page.goto("/movies/603?tab=related");
  const universe = page.getByRole("region", { name: "The Matrix Youniverse" });
  const sequel = universe.getByRole("listitem").filter({ hasText: "After this" });
  await expect(sequel).toContainText("The Matrix Reloaded");
  await sequel.getByRole("link", { name: /The Matrix Reloaded/ }).click();
  await expect(page).toHaveURL("/movies/604");
  await page.getByRole("link", { name: "Related", exact: true }).click();
  const predecessor = page
    .getByRole("region", { name: /Youniverse$/ })
    .getByRole("listitem")
    .filter({ hasText: "Before this" });
  await expect(predecessor.getByRole("link", { name: /The Matrix/ })).toHaveAttribute(
    "href",
    "/movies/603",
  );

  await page.goto("/admin/links?view=verified");
  await expect(verified.getByRole("listitem").filter({ hasText: LINK })).toBeVisible();
  await verified.getByRole("button", { name: `Remove link: ${LINK}` }).click();
  await confirm(page, "Remove");
  await expect(verified.getByText(LINK)).toHaveCount(0);
  await page.goto("/movies/603?tab=related");
  await expect(page.getByRole("heading", { level: 1, name: "The Matrix" })).toBeVisible();
  await expect(page.getByRole("region", { name: /Youniverse$/ })).toHaveCount(0);
});
