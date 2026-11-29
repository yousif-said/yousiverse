import { signIn } from "./session";
import { expect, test } from "./test";

test("finds a person on the People page, follows them, and is followed back from an alert", async ({
  page,
  browser,
}) => {
  const stamp = Date.now().toString(36);
  const [ada, grace] = [`ada_${stamp}`, `grace_${stamp}`];
  await signIn(page, undefined, { username: ada, name: "Ada Follower" });
  const other = await browser.newPage();
  await signIn(other, undefined, { username: grace, name: "Grace Followed" });

  // People are not mixed in with titles: the title search only points the way.
  await page.goto(`/search?q=${grace}`);
  await expect(page.getByRole("region", { name: "People" })).toHaveCount(0);
  await page.getByRole("link", { name: `Search people for “${grace}”` }).click();
  await expect(page).toHaveURL(`/people?q=${grace}`);

  // Ada finds Grace and follows her from her profile.
  await page
    .getByRole("region", { name: "People" })
    .getByRole("link", { name: /Grace Followed/ })
    .click();
  await expect(page).toHaveURL(`/u/${grace}`);
  await expect(page.getByRole("link", { name: "0 followers" })).toBeVisible();
  const followed = page.waitForResponse(/follows\.follow/);
  await page.getByRole("button", { name: "Follow", exact: true }).click();
  await followed;
  await expect(page.getByRole("button", { name: "Following" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  // The counts at the top open the lists of people, each at its own address.
  await page.getByRole("link", { name: "1 follower", exact: true }).click();
  await expect(page).toHaveURL(`/u/${grace}/followers`);
  const followers = page.getByRole("region", { name: "Followers" });
  await expect(followers.getByRole("link", { name: /Ada Follower/ })).toHaveAttribute(
    "href",
    `/u/${ada}`,
  );
  await expect(page.getByRole("navigation", { name: "Profile sections" })).not.toContainText(
    "Followers",
  );
  await followers.getByRole("link", { name: "Close" }).click();
  await expect(page).toHaveURL(`/u/${grace}`);
  await expect(page.getByRole("region", { name: "Followers" })).toHaveCount(0);

  // Grace is told she has a new follower, and follows back from there.
  await other.goto("/");
  await expect(other.getByRole("link", { name: /Alerts\s*1 new/ })).toBeVisible();
  await other.goto("/alerts");
  const news = other.getByRole("region", { name: "New followers" });
  await expect(news.getByRole("link", { name: /Ada Follower/ })).toBeVisible();
  const followedBack = other.waitForResponse(/follows\.follow/);
  await news.getByRole("button", { name: "Follow back", exact: true }).click();
  await followedBack;
  // Seeing the page clears the count; the follower stays listed.
  await expect(other.getByRole("link", { name: /Alerts\s*1 new/ })).toHaveCount(0);
  await expect(news.getByRole("link", { name: /Ada Follower/ })).toBeVisible();

  // The two are now friends, and Ada's People page says so.
  await page.goto("/people");
  await expect(
    page.getByRole("region", { name: "Friends" }).getByRole("link", { name: /Grace Followed/ }),
  ).toBeVisible();

  // Ada changes her mind.
  await page.goto(`/u/${grace}`);
  const unfollowed = page.waitForResponse(/follows\.unfollow/);
  await page.getByRole("button", { name: /Following|Friends/ }).click();
  await unfollowed;
  await expect(page.getByRole("button", { name: "Follow back", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "0 followers" })).toBeVisible();
  await other.close();
});

test("shows friends-only library entries to friends and to no one else", async ({
  page,
  browser,
}) => {
  const stamp = Date.now().toString(36);
  const [owner, friend] = [`owner_${stamp}`, `friend_${stamp}`];
  await signIn(page, undefined, { username: owner, name: "Careful Owner" });
  const other = await browser.newPage();
  await signIn(other, undefined, { username: friend, name: "Close Friend" });

  await page.goto("/movies/603");
  let stored = page.waitForResponse(/library\.save/);
  await page.getByRole("button", { name: "Watched" }).click();
  await stored;
  stored = page.waitForResponse(/library\.save/);
  await page.getByRole("button", { name: "Who can see this in your library: Everyone" }).click();
  await stored;
  await expect(
    page.getByRole("button", { name: "Who can see this in your library: Friends" }),
  ).toBeVisible();
  await page.goto("/library");
  const finished = page.getByRole("region", { name: "Finished" }).getByRole("article");
  await expect(finished).toHaveCount(1);
  await expect(finished).toContainText("The Matrix");
  await expect(finished).toContainText("Friends only");

  // Following one way is not friendship.
  await other.goto(`/u/${owner}`);
  let followed = other.waitForResponse(/follows\.follow/);
  await other.getByRole("button", { name: "Follow", exact: true }).click();
  await followed;
  await other.reload();
  await expect(other.getByText("Nothing in this library yet.")).toBeVisible();

  await page.goto(`/u/${friend}`);
  followed = page.waitForResponse(/follows\.follow/);
  await page.getByRole("button", { name: "Follow back", exact: true }).click();
  await followed;

  await other.reload();
  await expect(other.getByRole("link", { name: /The Matrix/ })).toBeVisible();
  const visitor = await browser.newPage();
  await visitor.goto(`/u/${owner}`);
  await expect(visitor.getByText("Nothing in this library yet.")).toBeVisible();
  await visitor.close();
  await other.close();
});

test("asks a signed-out visitor to sign in before following", async ({ page, browser }) => {
  const username = `solo_${Date.now().toString(36)}`;
  const owner = await browser.newPage();
  await signIn(owner, undefined, { username, name: "Solo Shelf" });
  await owner.close();

  await page.goto(`/u/${username}`);
  await expect(page.getByText("to follow Solo Shelf.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Follow", exact: true })).toHaveCount(0);

  await page.goto(`/u/${username}/following`);
  await expect(page.getByText("Not following anyone yet.")).toBeVisible();
});
