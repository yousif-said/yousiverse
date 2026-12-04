import { signIn } from "./session";
import { expect, test } from "./test";

test("shows a signed-in person their library's calendar, with type filters", async ({ page }) => {
  await signIn(page);
  await page.goto("/library");
  await page.getByRole("navigation").getByRole("link", { name: "Calendar" }).click();
  await expect(page).toHaveURL("/calendar");
  await expect(page.getByRole("heading", { level: 1, name: "Calendar" })).toBeVisible();

  // A new account's library is empty, so nothing of theirs is coming up.
  await expect(
    page.getByText("Nothing in your library has a release date in the next 90 days"),
  ).toBeVisible();

  const types = page.getByRole("navigation", { name: "Filter by type" });
  await expect(types.getByRole("link", { name: /^Books/ })).toHaveCount(0);
  await types.getByRole("link", { name: /^Games/ }).click();
  await expect(page).toHaveURL("/calendar?type=game");
  await expect(types.getByRole("link", { name: /^Games/ })).toHaveAttribute("aria-current", "true");
});
