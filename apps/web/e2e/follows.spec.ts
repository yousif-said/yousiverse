import { finish, signIn } from "./session";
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

  await page.goto(`/search?q=${grace}`);
  await expect(page.getByRole("region", { name: "Users" })).toHaveCount(0);
  await page
    .getByRole("group", { name: "What are you searching for?" })
    .getByRole("button", { name: "Users" })
    .click();
  await expect(page).toHaveURL(`/people?q=${grace}`);

  await page
    .getByRole("region", { name: "Users" })
    .getByRole("link", { name: /Grace Followed/ })
    .last()
    .click();
  await expect(page).toHaveURL(`/u/${grace}`);
  await expect(page.getByRole("button", { name: "0 followers" })).toBeVisible();
  const followed = page.waitForResponse(/follows\.follow/);
  await page.getByRole("button", { name: "Follow", exact: true }).click();
  await followed;
  await expect(page.getByRole("button", { name: "Following", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  const followerCount = page.getByRole("button", { name: "1 follower", exact: true });
  await followerCount.click();
  const followers = page.getByRole("dialog", { name: "Followers" });
  await expect(followers.getByRole("link", { name: /Ada Follower/ })).toHaveAttribute(
    "href",
    `/u/${ada}`,
  );
  await expect(followers.getByText("You", { exact: true })).toBeVisible();
  await expect(page).toHaveURL(`/u/${grace}`);
  await page.keyboard.press("Escape");
  await expect(followers).toHaveCount(0);
  await expect(followerCount).toBeFocused();

  await page.goto(`/u/${grace}?people=followers`);
  await expect(followers.getByRole("link", { name: /Ada Follower/ })).toBeVisible();
  await followers.getByRole("button", { name: "Done" }).click();
  await expect(followers).toHaveCount(0);
  await expect(page).toHaveURL(`/u/${grace}`);

  await other.goto("/");
  await expect(other.getByRole("link", { name: /Notifications\s*1 new/ })).toBeVisible();
  await other.goto("/notifications");
  await expect(other).toHaveURL("/notifications?show=followers");
  const news = other.getByRole("region", { name: "Since you last looked" });
  await expect(news.getByRole("link", { name: /Ada Follower/ })).toBeVisible();
  const followedBack = other.waitForResponse(/follows\.follow/);
  await news.getByRole("button", { name: "Follow back", exact: true }).click();
  await followedBack;
  await expect(other.getByRole("link", { name: /Notifications\s*1 new/ })).toHaveCount(0);
  await expect(news.getByRole("link", { name: /Ada Follower/ })).toBeVisible();
  await expect(other).toHaveURL("/notifications?show=followers");

  await page.goto("/people?show=friends");
  await expect(
    page
      .getByRole("region", { name: "Friends" })
      .getByRole("link", { name: /Grace Followed/ })
      .last(),
  ).toBeVisible();

  await page.goto(`/u/${grace}`);
  const unfollowed = page.waitForResponse(/follows\.unfollow/);
  await page.getByRole("button", { name: /Following|Friends/ }).click();
  await unfollowed;
  await expect(page.getByRole("button", { name: "Follow back", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "0 followers" })).toBeVisible();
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
  await finish(page, "Watched");
  await page.getByRole("button", { name: "Who can see this in your library: Everyone" }).click();
  const stored = page.waitForResponse(/library\.save/);
  await page.getByRole("menuitemradio", { name: "Friends" }).click();
  await stored;
  await expect(
    page.getByRole("button", { name: "Who can see this in your library: Friends" }),
  ).toBeVisible();
  await page.goto("/library");
  const finished = page.getByRole("region", { name: "Finished" }).getByRole("article");
  await expect(finished).toHaveCount(1);
  await expect(finished).toContainText("The Matrix");
  await expect(finished).toContainText("Friends only");

  await other.goto(`/u/${owner}`);
  let followed = other.waitForResponse(/follows\.follow/);
  await other.getByRole("button", { name: "Follow", exact: true }).click();
  await followed;
  await other.reload();
  await expect(other.getByText("Nothing in this library yet")).toBeVisible();

  await page.goto(`/u/${friend}`);
  followed = page.waitForResponse(/follows\.follow/);
  await page.getByRole("button", { name: "Follow back", exact: true }).click();
  await followed;

  await other.reload();
  await expect(
    other.getByRole("region", { name: "Library" }).getByRole("link", { name: /The Matrix/ }),
  ).toBeVisible();
  const visitor = await browser.newPage();
  await signIn(visitor);
  await visitor.goto(`/u/${owner}`);
  await expect(visitor.getByText("Nothing in this library yet")).toBeVisible();
  await visitor.close();
  await other.close();
});

test("says so when someone follows nobody", async ({ page }) => {
  const username = `solo_${Date.now().toString(36)}`;
  await signIn(page, undefined, { username, name: "Solo Shelf" });

  await page.goto(`/u/${username}`);
  await page.getByRole("button", { name: "0 following", exact: true }).click();
  await expect(
    page.getByRole("dialog", { name: "Following" }).getByText("Not following anyone yet"),
  ).toBeVisible();
});
