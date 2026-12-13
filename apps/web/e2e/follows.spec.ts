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

  // People are not mixed in with titles: the title search only points the way.
  await page.goto(`/search?q=${grace}`);
  await expect(page.getByRole("region", { name: "Users" })).toHaveCount(0);
  await page
    .getByRole("navigation", { name: "Search for" })
    .getByRole("link", { name: "Users" })
    .click();
  await expect(page).toHaveURL(`/people?q=${grace}`);

  // Ada finds Grace and follows her from her profile.
  await page
    .getByRole("region", { name: "Users" })
    .getByRole("link", { name: /Grace Followed/ })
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

  // The counts at the top open the lists of people in a dialog over the profile.
  const followerCount = page.getByRole("button", { name: "1 follower", exact: true });
  await followerCount.click();
  const followers = page.getByRole("dialog", { name: "Followers" });
  await expect(followers.getByRole("link", { name: /Ada Follower/ })).toHaveAttribute(
    "href",
    `/u/${ada}`,
  );
  await expect(followers.getByText("You", { exact: true })).toBeVisible();
  await expect(page).toHaveURL(`/u/${grace}`);
  // Escape closes it and gives focus back to the count that opened it.
  await page.keyboard.press("Escape");
  await expect(followers).toHaveCount(0);
  await expect(followerCount).toBeFocused();

  // An address can open it too, and closing it takes the list out of the address.
  await page.goto(`/u/${grace}?people=followers`);
  await expect(followers.getByRole("link", { name: /Ada Follower/ })).toBeVisible();
  await followers.getByRole("button", { name: "Done" }).click();
  await expect(followers).toHaveCount(0);
  await expect(page).toHaveURL(`/u/${grace}`);

  // Grace is told she has a new follower, and follows back from there.
  await other.goto("/");
  await expect(other.getByRole("link", { name: /Notifications\s*1 new/ })).toBeVisible();
  // With nothing else new, Notifications opens on her followers, and says so in the address.
  await other.goto("/notifications");
  await expect(other).toHaveURL("/notifications?show=followers");
  const news = other.getByRole("region", { name: "New followers" });
  await expect(news.getByRole("link", { name: /Ada Follower/ })).toBeVisible();
  const followedBack = other.waitForResponse(/follows\.follow/);
  await news.getByRole("button", { name: "Follow back", exact: true }).click();
  await followedBack;
  // Seeing the page clears the count; the follower stays listed.
  await expect(other.getByRole("link", { name: /Notifications\s*1 new/ })).toHaveCount(0);
  await expect(news.getByRole("link", { name: /Ada Follower/ })).toBeVisible();
  await expect(other).toHaveURL("/notifications?show=followers");

  // The two are now friends, and Ada's People page says so.
  await page.goto("/people?show=friends");
  await expect(
    page.getByRole("region", { name: "Friends" }).getByRole("link", { name: /Grace Followed/ }),
  ).toBeVisible();

  // Ada changes her mind.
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
  const stored = page.waitForResponse(/library\.save/);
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
  await expect(
    other.getByRole("region", { name: "Library" }).getByRole("link", { name: /The Matrix/ }),
  ).toBeVisible();
  const visitor = await browser.newPage();
  await signIn(visitor);
  await visitor.goto(`/u/${owner}`);
  await expect(visitor.getByText("Nothing in this library yet.")).toBeVisible();
  await visitor.close();
  await other.close();
});

test("says so when someone follows nobody", async ({ page }) => {
  const username = `solo_${Date.now().toString(36)}`;
  await signIn(page, undefined, { username, name: "Solo Shelf" });

  await page.goto(`/u/${username}`);
  await page.getByRole("button", { name: "0 following", exact: true }).click();
  await expect(
    page.getByRole("dialog", { name: "Following" }).getByText("Not following anyone yet."),
  ).toBeVisible();
});
