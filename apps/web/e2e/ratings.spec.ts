import { finish, rate, setDial, signIn } from "./session";
import { expect, test } from "./test";

test("rates a movie only when Save is pressed, which also marks it watched", async ({ page }) => {
  await signIn(page);
  await page.goto("/movies/603");

  // Other people may already have rated this title, so only this person's own rating is checked.
  const slider = page.getByRole("slider", { name: "Your rating" });
  await expect(slider).toHaveAttribute("aria-valuetext", "Not rated");

  // Moving the needle is not a rating: Cancel puts it back, and nothing was stored.
  await setDial(page, 7);
  await expect(page.locator(".dial__num")).toHaveText("8.25");
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(slider).toHaveAttribute("aria-valuetext", "Not rated");
  await setDial(page, 3);
  await page.reload();
  await expect(slider).toHaveAttribute("aria-valuetext", "Not rated");

  await rate(page, 7);
  await expect(page.getByText("Marked as watched")).toBeVisible();
  await expect(page.getByText(/Everyone [\d.]+ from \d+ ratings?/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Watched", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await page.reload();
  await expect(slider).toHaveAttribute("aria-valuenow", "8.25");
  await expect(slider).toHaveAttribute("aria-valuetext", "8.25 out of 10");

  // A watched title keeps its rating: it can be changed, and cleared only once it is moved on.
  await expect(page.getByRole("button", { name: "Clear rating" })).toHaveCount(0);
  await expect(page.getByText("To clear your rating, change the status first")).toBeVisible();
  const moved = page.waitForResponse(/library\.save/);
  await page.getByRole("button", { name: "Want to watch" }).click();
  await moved;
  const cleared = page.waitForResponse(/ratings\.remove/);
  await page.getByRole("button", { name: "Clear rating" }).click();
  await cleared;
  await page.reload();
  await expect(slider).toHaveAttribute("aria-valuetext", "Not rated");
});

test("asks for a rating before marking a title watched, and saves nothing if it is closed", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/movies/603");

  await page.getByRole("button", { name: "Watched", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Rate it to mark it as watched" });
  await expect(dialog.getByRole("button", { name: "Save and mark as watched" })).toBeDisabled();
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

test("rates one episode in a dialog from its season, which marks it watched", async ({ page }) => {
  await signIn(page);
  await page.goto("/tv/95396/seasons/1");

  await page.getByRole("button", { name: "Rate episode 2" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Season 1, episode 2")).toBeVisible();
  // The dialog's one Save stays off until the dial moves, and saving closes it.
  await expect(dialog.getByRole("button", { name: "Save rating" })).toBeDisabled();
  await rate(page, 2);
  await expect(dialog).toBeHidden();
  await expect(page.getByText("Episode marked watched")).toBeVisible();

  // Rating it never left the season.
  await expect(page).toHaveURL("/tv/95396/seasons/1");
  await expect(page.getByText("Your rating: 9.5")).toBeVisible();
  await expect(page.getByRole("button", { name: "Watched: episode 2" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Rate episode 1" })).toBeVisible();

  // Unmarking it takes the rating that marked it, and Undo gives both back.
  await page.getByRole("button", { name: "Watched: episode 2" }).click();
  const unmarked = page
    .getByRole("status")
    .filter({ hasText: "Episode 2 unmarked, and its rating removed" });
  await expect(page.getByText("Your rating: 9.5")).toHaveCount(0);
  await unmarked.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText("Your rating: 9.5")).toBeVisible();
  await expect(page.getByRole("button", { name: "Watched: episode 2" })).toBeVisible();

  // Rating an episode does not rate the show.
  await page.goto("/tv/95396");
  await expect(page.getByRole("slider", { name: "Your rating" })).toHaveAttribute(
    "aria-valuetext",
    "Not rated",
  );
});

test("marks a whole season watched without asking for ratings, and steps across seasons", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/tv/95396?season=1");

  const marked = page.waitForResponse(/library\.setSeasonWatched/);
  await page.getByRole("button", { name: "Mark season 1 watched" }).click();
  await marked;
  await expect(page.getByText(/Season 1: \d+ episodes marked watched/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Watched: episode 1" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Unmark season 1" })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  // Watching episodes starts the show; it does not finish it.
  await expect(page.getByRole("button", { name: "Watching" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  // The last episode of a season leads on to the first of the next.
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
  const question = page.getByRole("dialog", { name: "Who should see what you add?" });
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

  // It is not asked again, and the next thing starts on the same choice.
  await page.goto("/games/113112");
  const next = page.waitForResponse(/library\.save/);
  await page.getByRole("button", { name: "Want to play" }).click();
  await next;
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Who can see this in your library: Friends" }),
  ).toBeVisible();
  await expect(page.getByLabel("Who can read this review")).toHaveValue("friends");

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
