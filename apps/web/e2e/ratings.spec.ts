import { finish, rate, setDial, signIn } from "./session";
import { expect, test } from "./test";

test("rates a movie only when Save is pressed, which also marks it watched", async ({ page }) => {
  await signIn(page);
  await page.goto("/movies/603");

  const slider = page.getByRole("slider", { name: "Your rating" });
  await expect(slider).toHaveAttribute("aria-valuetext", "Not rated");

  await setDial(page, 7);
  await expect(page.locator(".dial__num")).toHaveText("8.25");
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(slider).toHaveAttribute("aria-valuetext", "Not rated");
  await setDial(page, 3);
  await page.reload();
  await expect(slider).toHaveAttribute("aria-valuetext", "Not rated");

  await rate(page, 7);
  await expect(page.getByText("Marked as watched")).toBeVisible();
  await expect(page.getByText("Community")).toBeVisible();
  await expect(page.getByText(/\d+ ratings?/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Watched", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await page.reload();
  await expect(slider).toHaveAttribute("aria-valuenow", "8.25");
  await expect(slider).toHaveAttribute("aria-valuetext", "8.25 out of 10");

  await expect(page.getByRole("button", { name: "Clear rating" })).toHaveCount(0);
  await expect(page.getByText("To clear your rating, change the status first")).toBeVisible();
  await page.getByRole("button", { name: "Want to watch" }).click();
  const question = page.getByRole("dialog", { name: "Change to “Want to watch”?" });
  await expect(question).toContainText("Your rating will be deleted too.");
  const moved = page.waitForResponse(/library\.save/);
  await question.getByRole("button", { name: "Change" }).click();
  await moved;
  await page.reload();
  await expect(slider).toHaveAttribute("aria-valuetext", "Not rated");
});

test("asks for a rating before marking a title watched, and saves nothing if it is closed", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/movies/603");

  await page.getByRole("button", { name: "Watched", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Rate to mark as watched" });
  await expect(dialog.getByRole("button", { name: "Save", exact: true })).toBeDisabled();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: "Watched", exact: true })).toHaveAttribute(
    "aria-pressed",
    "false",
  );

  await finish(page, "Watched", 6);
  await expect(page.getByRole("button", { name: "Watched", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByRole("slider", { name: "Your rating" })).toHaveAttribute(
    "aria-valuenow",
    "8.5",
  );
});

test("rates one episode in a dialog from its season, and clears it there", async ({ page }) => {
  await signIn(page);
  await page.goto("/tv/95396/seasons/1");

  await page.getByRole("button", { name: "Rate episode 2" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Season 1, episode 2")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Save", exact: true })).toBeDisabled();
  await rate(page, 2);
  await expect(dialog.getByRole("status")).toHaveText("Saved");
  await expect(dialog).toBeHidden();

  await expect(page).toHaveURL("/tv/95396/seasons/1");
  await expect(page.getByText("Your rating: 9.5")).toBeVisible();
  await expect(page.getByRole("button", { name: /Watched/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Rate episode 1", exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Change your rating of episode 2" }).click();
  const cleared = page.waitForResponse(/ratings\.remove/);
  await dialog.getByRole("button", { name: "Clear rating" }).click();
  await cleared;
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByText("Your rating: 9.5")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Rate episode 2", exact: true })).toBeVisible();

  await page.goto("/tv/95396");
  await expect(page.getByRole("slider", { name: "Your rating" })).toHaveAttribute(
    "aria-valuetext",
    "Not rated",
  );
});

test("rates a season, stays on the season it was opened on, and steps across seasons", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/tv/95396?tab=episodes");

  await page.getByRole("button", { name: "Rate season 2" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "Season 2" })).toBeVisible();
  await rate(page, 4);
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL("/tv/95396?season=2");
  await expect(page.getByRole("button", { name: "Change your rating of season 2" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Watching" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await page.getByRole("button", { name: "Rate episode 1", exact: true }).click();
  await rate(page, 2);
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL("/tv/95396?season=2");
  await expect(page.getByRole("button", { name: "Change your rating of episode 1" })).toBeVisible();

  await page.goto("/tv/95396/seasons/1/episodes/9");
  const onward = page.getByRole("navigation", { name: "Episodes either side of this one" });
  await onward.getByRole("link", { name: "Season 2, episode 1" }).click();
  await expect(page).toHaveURL("/tv/95396/seasons/2/episodes/1");
  await expect(onward.getByRole("link", { name: "Season 1, episode 9" })).toBeVisible();
});

test("asks once who should see what a person adds, at their first save", async ({ page }) => {
  await signIn(page, undefined, { privacyChosen: false });
  await page.goto("/movies/603");

  await page.getByRole("button", { name: "Want to watch" }).click();
  const question = page.getByRole("dialog", { name: "Default privacy" });
  await question.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("button", { name: "Want to watch" })).toHaveAttribute(
    "aria-pressed",
    "false",
  );

  await page.getByRole("button", { name: "Want to watch" }).click();
  await question.getByRole("button", { name: "Friends" }).click();
  const saved = page.waitForResponse(/library\.save/);
  await question.getByRole("button", { name: "Save and continue" }).click();
  await saved;
  await expect(
    page.getByRole("button", { name: "Who can see this in your library: Friends" }),
  ).toBeVisible();

  await page.goto("/games/113112");
  const next = page.waitForResponse(/library\.save/);
  await page.getByRole("button", { name: "Want to play" }).click();
  await next;
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Who can see this in your library: Friends" }),
  ).toBeVisible();
  await expect(page.getByLabel("Review visibility")).toHaveValue("friends");

  await page.goto("/settings/privacy");
  const choice = page.getByRole("group", { name: "Who sees what you add" });
  await expect(choice.getByRole("button", { name: "Friends" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const changed = page.waitForResponse(/profiles\.setDefaultVisibility/);
  await choice.getByRole("button", { name: "Only you" }).click();
  await changed;
  await page.reload();
  await expect(choice.getByRole("button", { name: "Only you" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("ranks a show's seasons from its page, and changes the order", async ({ page }) => {
  await signIn(page);
  await page.goto("/tv/95396");
  const seasons = page.getByRole("region", { name: "Seasons" });
  await expect(seasons.getByRole("button", { name: "Rate season 1" })).toBeVisible();
  await seasons.getByRole("button", { name: "Rank seasons" }).click();
  const dialog = page.getByRole("dialog", { name: "Rank the seasons" });
  await dialog.getByRole("button", { name: "Season 2" }).click();
  await dialog.getByRole("button", { name: "Season 1" }).click();
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(dialog).toBeHidden();

  const ranked = page.getByRole("region", { name: "Your season ranking" });
  await expect(ranked.getByRole("listitem").first()).toContainText("Season 2");
  await ranked.getByRole("button", { name: "Edit ranking" }).click();
  await dialog.getByRole("button", { name: "Move Season 2 down" }).click();
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(ranked.getByRole("listitem").first()).toContainText("Season 1");
});
