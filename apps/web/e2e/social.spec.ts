import type { Page } from "@playwright/test";
import { openReviews, rate, signIn } from "./session";
import { expect, test } from "./test";

async function andStore(page: Page, request: RegExp, action: Promise<unknown>) {
  const stored = page.waitForResponse(request);
  await action;
  await stored;
}

/** Two people who follow each other, each in a page of their own. */
async function twoFriends(page: Page, other: Page, stamp: string) {
  const [me, friend] = [`soc_one_${stamp}`, `soc_two_${stamp}`];
  await signIn(page, undefined, { username: me, name: "First Friend" });
  await signIn(other, undefined, { username: friend, name: "Second Friend" });
  await page.goto(`/u/${friend}`);
  await andStore(
    page,
    /follows\.follow/,
    page.getByRole("button", { name: "Follow", exact: true }).click(),
  );
  await other.goto(`/u/${me}`);
  await andStore(
    other,
    /follows\.follow/,
    other.getByRole("button", { name: "Follow back", exact: true }).click(),
  );
  return { me, friend };
}

test("keeps a spoiler back until asked, and tells a review's author about a reply", async ({
  page,
  browser,
}) => {
  // A name of this run's own: the local database keeps earlier runs' reviews of the same film.
  const stamp = Date.now().toString(36);
  const author = `Reviewer ${stamp}`;
  await signIn(page, undefined, { username: `rev_${stamp}`, name: author });
  await page.goto("/movies/603");
  const slider = page.getByRole("slider", { name: "Your rating" });
  await slider.focus();
  await slider.press("End");
  await page.getByLabel("Your review").fill("He was the one all along.");
  await page.getByRole("switch", { name: "Contains spoilers" }).click();
  await andStore(page, /reviews\.save/, page.getByRole("button", { name: "Post review" }).click());
  await expect(page.getByRole("heading", { name: "Your review", exact: true })).toBeVisible();

  // Someone who has not seen it is told there are spoilers, and reads them only on asking.
  const other = await browser.newPage();
  await signIn(other, undefined, { name: "Reader Two" });
  await other.goto("/movies/603");
  await openReviews(other);
  const theirs = other.getByRole("listitem").filter({ hasText: `rev_${stamp}` });
  await expect(theirs.getByText("Contains spoilers.")).toBeVisible();
  await expect(theirs.getByText("He was the one all along.")).toHaveCount(0);
  await theirs.getByRole("button", { name: "Show spoilers" }).click();
  await expect(theirs.getByText("He was the one all along.")).toBeVisible();

  await other.getByRole("button", { name: `Reply to ${author}’s review` }).click();
  await other.getByLabel(`Reply to ${author}’s review`).fill("No way.");
  await andStore(
    other,
    /reviews\.reply/,
    other.getByRole("button", { name: "Reply", exact: true }).click(),
  );
  await expect(theirs.getByText("No way.")).toBeVisible();
  await other.close();

  // The author finds it under Replies, and under their review.
  await page.goto("/library");
  await page
    .getByRole("navigation")
    .getByRole("link", { name: /Notifications/ })
    .click();
  await expect(page).toHaveURL("/notifications?show=replies");
  const replies = page.getByRole("region", { name: "Replies to your reviews" });
  await expect(replies.getByText("“No way.”")).toBeVisible();
  await replies.getByRole("link", { name: "The Matrix" }).click();
  await expect(page).toHaveURL("/movies/603");
  await page.getByRole("button", { name: "1 reply to your review" }).click();
  await expect(
    page.getByRole("article").filter({ hasText: "Your review" }).getByText("No way."),
  ).toBeVisible();
});

test("recommends a title to a friend, who adds it to their want list", async ({
  page,
  browser,
}) => {
  const other = await browser.newPage();
  await twoFriends(page, other, Date.now().toString(36));

  await page.goto("/games/113112");
  await page.getByRole("button", { name: "Recommend", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Recommend to a friend" });
  await dialog.getByRole("checkbox", { name: /Second Friend/ }).click();
  await dialog.getByLabel("Add a note (optional)").fill("You will love this.");
  await andStore(page, /recommend\.send/, dialog.getByRole("button", { name: "Send" }).click());
  await expect(dialog).toBeHidden();
  // Asking again shows it was sent.
  await page.getByRole("button", { name: "Recommend", exact: true }).click();
  await expect(dialog.getByText("Already recommended")).toBeVisible();

  await other.goto("/notifications?show=recommended");
  const recommended = other.getByRole("region", { name: "Recommended by friends" });
  await expect(recommended.getByRole("link", { name: "Hades", exact: true })).toBeVisible();
  await expect(recommended.getByText("“You will love this.”")).toBeVisible();
  await andStore(
    other,
    /library\.save/,
    recommended.getByRole("button", { name: "Want to play: Hades" }).click(),
  );
  await expect(recommended.getByText("Want to play", { exact: true })).toBeVisible();
  await andStore(
    other,
    /recommend\.dismiss/,
    recommended.getByRole("button", { name: "Dismiss Hades" }).click(),
  );
  await expect(other.getByText("Nothing recommended yet")).toBeVisible();
  await other.close();
});

test("a club's admin sets its current pick, which leads the club's page", async ({ page }) => {
  const stamp = Date.now().toString(36);
  await signIn(page, undefined, { username: `pick_${stamp}`, name: "Club Admin" });
  await page.goto("/clubs");
  await page.getByRole("button", { name: "Start a club" }).click();
  const form = page.getByRole("dialog", { name: "Start a club" });
  await form.getByLabel("Name").fill(`Now Showing ${stamp}`);
  await form.getByRole("button", { name: "Movies", exact: true }).click();
  await form.getByRole("button", { name: "Anyone" }).click();
  await form.getByRole("button", { name: "Start club" }).click();
  await expect(page).toHaveURL(/\/clubs\/[0-9a-f-]{36}$/);
  const clubUrl = page.url();

  await page.goto("/movies/603");
  await rate(page, 4);
  await page.getByRole("button", { name: "Pick for a club" }).click();
  const picking = page.getByRole("dialog", { name: "Pick for a club" });
  await picking.getByRole("checkbox", { name: /Now Showing/ }).click();
  await andStore(page, /clubs\.addPick/, picking.getByRole("button", { name: "Save" }).click());

  await page.goto(clubUrl);
  await expect(page.getByRole("region", { name: "Current pick" })).toHaveCount(0);
  await andStore(
    page,
    /clubs\.setCurrentPick/,
    page.getByRole("button", { name: "Make The Matrix the current pick" }).click(),
  );
  const current = page.getByRole("region", { name: "Current pick" });
  await expect(current.getByRole("link", { name: "The Matrix", exact: true })).toBeVisible();
  await expect(current.getByRole("list", { name: "Members' ratings" })).toContainText("You");

  await andStore(
    page,
    /clubs\.setCurrentPick/,
    current.getByRole("button", { name: /^Clear the current pick/ }).click(),
  );
  await expect(current).toHaveCount(0);
});
