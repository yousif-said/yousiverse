import type { Page } from "@playwright/test";
import { chooseUsername, confirm, rate, signIn } from "./session";
import { expect, test } from "./test";

async function startClub(page: Page, name: string, covers: string[], isPrivate = false) {
  await page.getByRole("button", { name: "Start a club" }).click();
  const dialog = page.getByRole("dialog", { name: "Start a club" });
  await dialog.getByLabel("Name").fill(name);
  for (const kind of covers) {
    await dialog.getByRole("button", { name: kind, exact: true }).click();
  }
  await dialog.getByRole("button", { name: isPrivate ? "Private" : "Public", exact: true }).click();
  return dialog;
}

test("starts a private club that only people with its link can see and join", async ({
  page,
  browser,
}) => {
  const stamp = Date.now().toString(36);
  const clubName = `Friday Films ${stamp}`;
  await signIn(page);
  await chooseUsername(page, `host_${stamp}`, "Club Host");

  await page.goto("/library");
  await page.getByRole("navigation").getByRole("link", { name: "Clubs", exact: true }).click();
  await expect(page).toHaveURL("/clubs");
  await expect(page.getByText("No clubs yet")).toBeVisible();

  const form = await startClub(page, clubName, ["Movies", "TV"], true);
  await form.getByLabel("What is it about?").fill("One film a week.");
  await form.getByRole("button", { name: "Start club" }).click();

  await expect(page).toHaveURL(/\/clubs\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { level: 1, name: clubName })).toBeVisible();
  const head = page.getByRole("main");
  await expect(head.getByText("Private", { exact: true }).first()).toBeVisible();
  await expect(head.getByText("Movies", { exact: true })).toBeVisible();
  await expect(head.getByText("TV", { exact: true })).toBeVisible();
  await expect(head.getByText("1 member · Admin: you")).toBeVisible();
  const clubUrl = page.url();
  await page.getByRole("button", { name: "Edit club" }).click();
  await page.getByRole("button", { name: "Members", exact: true }).click();
  const inviteLink = await page.getByLabel("Invite link", { exact: true }).inputValue();
  expect(inviteLink).toContain(`${new URL(clubUrl).pathname}?invite=`);

  const guest = await browser.newPage();
  await signIn(guest);
  await chooseUsername(guest, `guest_${stamp}`, "Club Guest");
  expect((await guest.goto(clubUrl))?.status()).toBe(404);
  await guest.goto("/clubs");
  await expect(guest.getByText(clubName)).toHaveCount(0);

  await guest.goto(inviteLink);
  await expect(guest.getByRole("heading", { level: 1, name: clubName })).toBeVisible();
  await expect(
    guest.getByText("Join this club to see its picks, discussions, and members"),
  ).toBeVisible();
  await expect(guest.getByRole("heading", { name: "Members" })).toHaveCount(0);
  const joined = guest.waitForResponse(/clubs\.join/);
  await guest.getByRole("button", { name: "Join club" }).click();
  await joined;
  await expect(guest).toHaveURL(clubUrl);
  await guest
    .getByRole("navigation", { name: "Parts of this club" })
    .getByRole("link", { name: /^Members/ })
    .click();
  const members = guest.getByRole("region", { name: "Members" });
  await expect(members.getByRole("link")).toHaveCount(2);
  await expect(members.getByRole("link", { name: /Club Host/ })).toBeVisible();

  await guest.goto("/clubs");
  await expect(
    guest
      .getByRole("region", { name: "Your clubs" })
      .getByRole("link", { name: new RegExp(clubName) }),
  ).toContainText("2 members");

  await guest.goto(clubUrl);
  const left = guest.waitForResponse(/clubs\.leave/);
  await guest.getByRole("button", { name: "Leave club" }).click();
  await confirm(guest, "Leave");
  await left;
  await expect(guest).toHaveURL("/clubs");
  expect((await guest.goto(clubUrl))?.status()).toBe(404);
  await guest.close();

  await page.getByRole("button", { name: "Details", exact: true }).click();
  await page.getByRole("button", { name: "Delete club" }).click();
  await confirm(page, "Delete club");
  await expect(page).toHaveURL("/clubs");
  await expect(page.getByText(clubName)).toHaveCount(0);
});

test("lists a public club for everyone with an account, who can join it", async ({
  page,
  browser,
}) => {
  const stamp = Date.now().toString(36);
  const clubName = `Slow Readers ${stamp}`;
  const owner = await browser.newPage();
  await signIn(owner);
  await chooseUsername(owner, `reader_${stamp}`, "Slow Reader");
  await owner.goto("/clubs");
  const form = await startClub(owner, clubName, []);
  await form.getByRole("button", { name: "Start club" }).click();
  await expect(form.getByRole("alert")).toHaveText("Choose at least one media type");
  await form.getByRole("button", { name: "Books", exact: true }).click();
  await form.getByRole("button", { name: "Start club" }).click();
  await expect(owner.getByRole("heading", { level: 1, name: clubName })).toBeVisible();
  const head = owner.getByRole("main");
  await expect(head.getByText("Public", { exact: true }).first()).toBeVisible();
  await expect(head.getByText("Books", { exact: true })).toBeVisible();
  await expect(head.getByText("1 member · Admin: you")).toBeVisible();
  await owner.close();

  await signIn(page);
  await page.goto("/clubs");
  await page
    .getByRole("region", { name: "Open to join" })
    .getByRole("link", { name: new RegExp(clubName) })
    .click();
  await expect(page.getByRole("heading", { level: 1, name: clubName })).toBeVisible();
  await expect(page.getByRole("button", { name: "Join club" })).toBeVisible();
  await page
    .getByRole("navigation", { name: "Parts of this club" })
    .getByRole("link", { name: /^Members/ })
    .click();
  await expect(
    page.getByRole("region", { name: "Members" }).getByRole("link", { name: /Slow Reader/ }),
  ).toBeVisible();
});

test("picks titles for a club from their pages, limited to what the club covers", async ({
  page,
}) => {
  const stamp = Date.now().toString(36);
  const clubName = `Pick Club ${stamp}`;
  await signIn(page);
  await chooseUsername(page, `picker_${stamp}`, "Club Picker");
  await page.goto("/clubs");
  const form = await startClub(page, clubName, ["Movies"]);
  await form.getByRole("button", { name: "Start club" }).click();
  await expect(page.getByRole("heading", { level: 1, name: clubName })).toBeVisible();
  const clubUrl = `${page.url()}?tab=picks`;
  await page.goto(clubUrl);
  await expect(page.getByText("No picks yet")).toBeVisible();

  await page.goto("/games/113112");
  await page.getByRole("button", { name: "Pick for a club" }).click();
  const none = page.getByRole("dialog", { name: "Pick for a club" });
  const row = none.getByRole("checkbox", { name: clubName });
  await expect(row).toBeDisabled();
  await expect(row).toContainText("Not for games");
  await none.getByRole("button", { name: "Cancel" }).click();

  await page.goto("/movies/603");
  await rate(page, 6);
  await expect(page.locator(".dial__num")).toHaveText("8.5");
  await page.getByRole("button", { name: "Pick for a club" }).click();
  await page.getByRole("checkbox", { name: new RegExp(`^${clubName}`) }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
  await page.goto(clubUrl);
  const picks = page.getByRole("region", { name: "Picks" }).getByRole("article");
  await expect(picks).toHaveCount(0);

  await page.goto("/movies/603");
  await page.getByRole("button", { name: "Pick for a club" }).click();
  await page.getByRole("checkbox", { name: new RegExp(`^${clubName}`) }).click();
  let stored = page.waitForResponse(/clubs\.addPick/);
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await stored;
  await expect(
    page.getByRole("main").getByRole("link", { name: new RegExp(clubName) }),
  ).toBeVisible();

  await page.goto(clubUrl);
  await expect(picks).toHaveCount(1);
  await expect(picks).toContainText("The Matrix");
  await expect(picks).toContainText(/Club average:\s*8\.5\s*from 1\s*rating/);

  stored = page.waitForResponse(/clubs\.removePick/);
  await page.getByRole("button", { name: "Remove The Matrix from this club's picks" }).click();
  await stored;
  await expect(picks).toHaveCount(0);
});

test("members discuss in a club: start a discussion, reply, and delete", async ({
  page,
  browser,
}) => {
  const stamp = Date.now().toString(36);
  const clubName = `Talkers ${stamp}`;
  await signIn(page);
  await chooseUsername(page, `talk_host_${stamp}`, "Talk Host");
  await page.goto("/clubs");
  const clubForm = await startClub(page, clubName, ["Books"]);
  await clubForm.getByRole("button", { name: "Start club" }).click();
  await expect(page.getByRole("heading", { level: 1, name: clubName })).toBeVisible();
  const clubUrl = page.url();

  await page
    .getByRole("navigation", { name: "Parts of this club" })
    .getByRole("link", { name: /^Picks/ })
    .click();
  await page.getByRole("button", { name: "Add a pick" }).click();
  const search = page.getByRole("dialog", { name: "Add a pick" });
  await search.getByLabel("Search for a title").fill("piranesi");
  const picked = page.waitForResponse(/clubs\.addFoundPick/);
  await search.getByRole("button", { name: "Add Piranesi", exact: true }).first().click();
  await picked;
  await search.getByRole("button", { name: "Done" }).click();
  await expect(page.getByRole("region", { name: "Picks" }).getByRole("article")).toContainText(
    "Piranesi",
  );

  await page
    .getByRole("navigation", { name: "Parts of this club" })
    .getByRole("link", { name: /^Discussions/ })
    .click();
  const discussions = page.getByRole("region", { name: "Discussions" });
  await expect(discussions.getByText("No discussions yet")).toBeVisible();
  await discussions.getByRole("button", { name: "Start a discussion" }).click();
  const discussionForm = page.getByRole("dialog", { name: "Start a discussion" });
  await discussionForm.getByLabel("Title").fill("Chapter one");
  await discussionForm.getByLabel("Opening post").fill("What about the house?");
  await discussionForm.getByLabel("About (optional)").selectOption({ label: "Piranesi" });
  await discussionForm.getByRole("button", { name: "Post", exact: true }).click();

  await expect(page).toHaveURL(/\/clubs\/[0-9a-f-]{36}\/discussions\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { level: 1, name: "Chapter one" })).toBeVisible();
  await expect(
    page
      .getByRole("main")
      .getByRole("link", { name: /Piranesi/ })
      .first(),
  ).toHaveAttribute("href", "/books/OL20893680W");
  await expect(page.getByText("What about the house?")).toBeVisible();
  await expect(page.getByText("0 replies")).toBeVisible();
  const discussionUrl = page.url();

  const guest = await browser.newPage();
  await signIn(guest);
  await chooseUsername(guest, `talk_guest_${stamp}`, "Talk Guest");
  await guest.goto(discussionUrl);
  await guest.getByRole("link", { name: `Join ${clubName}` }).click();
  await expect(guest).toHaveURL(clubUrl);
  const joined = guest.waitForResponse(/clubs\.join/);
  await guest.getByRole("button", { name: "Join club" }).click();
  await joined;
  await expect(guest.getByRole("button", { name: "Leave club" })).toBeVisible();
  await guest
    .getByRole("region", { name: "Discussions" })
    .getByRole("link", { name: "Chapter one" })
    .click();
  await guest.getByLabel("Your message").fill("Unsettling, in a good way.");
  await guest.getByRole("button", { name: "Post", exact: true }).click();
  await expect(guest.getByText("1 reply")).toBeVisible();
  await expect(guest.getByText("Unsettling, in a good way.")).toBeVisible();
  await guest.getByRole("button", { name: "Edit your message" }).click();
  const editing = guest.getByRole("dialog", { name: "Edit message" });
  await editing.getByLabel("Your message").fill("Unsettling, in the best way.");
  const edited = guest.waitForResponse(/discussions\.editReply/);
  await editing.getByRole("button", { name: "Save" }).click();
  await edited;
  await expect(guest.getByText("Unsettling, in the best way.")).toBeVisible();
  await expect(guest.getByText("· edited")).toBeVisible();
  await expect(guest.getByRole("button", { name: "Edit this discussion" })).toHaveCount(0);
  await expect(guest.getByRole("button", { name: "Delete this discussion" })).toHaveCount(0);
  await expect(
    guest.getByRole("button", { name: `Delete the message by talk_guest_${stamp}` }),
  ).toBeVisible();
  await guest.close();

  await page.goto(clubUrl);
  await expect(discussions.getByText(`talk_host_${stamp} ·`)).toContainText("last reply");
  await discussions.getByRole("link", { name: "Chapter one" }).click();
  const message = page.getByRole("listitem").filter({ hasText: "Unsettling, in the best way." });
  await message.getByRole("button", { name: `Reply to talk_guest_${stamp}` }).click();
  await message.getByLabel(`Your reply to talk_guest_${stamp}`).fill("How so?");
  await message.getByRole("button", { name: "Reply", exact: true }).click();
  await expect(message.getByRole("listitem").filter({ hasText: "How so?" })).toBeVisible();
  await expect(page.getByText("2 replies")).toBeVisible();
  await page.getByRole("button", { name: `Delete the message by talk_guest_${stamp}` }).click();
  await confirm(page, "Delete");
  await expect(page.getByText("0 replies")).toBeVisible();
  await page.getByRole("button", { name: "Delete this discussion" }).click();
  await confirm(page, "Delete");
  await expect(page).toHaveURL(clubUrl);
  await expect(discussions.getByText("No discussions yet")).toBeVisible();

  await page.getByRole("button", { name: "Edit club" }).click();
  await page.getByRole("button", { name: "Delete club" }).click();
  await confirm(page, "Delete club");
  await expect(page).toHaveURL("/clubs");
});

test("a member invites a friend, who accepts from their alerts", async ({ page, browser }) => {
  const stamp = Date.now().toString(36);
  const [host, friend] = [`inviter_${stamp}`, `invited_${stamp}`];
  const clubName = `Quiet Readers ${stamp}`;
  await signIn(page, undefined, { username: host, name: "Club Inviter" });
  const other = await browser.newPage();
  await signIn(other, undefined, { username: friend, name: "Invited Friend" });

  await page.goto(`/u/${friend}`);
  let followed = page.waitForResponse(/follows\.follow/);
  await page.getByRole("button", { name: "Follow", exact: true }).click();
  await followed;
  await other.goto(`/u/${host}`);
  followed = other.waitForResponse(/follows\.follow/);
  await other.getByRole("button", { name: "Follow back", exact: true }).click();
  await followed;

  await page.goto("/clubs");
  const form = await startClub(page, clubName, ["Books"], true);
  await form.getByRole("button", { name: "Start club" }).click();
  await expect(page.getByRole("heading", { level: 1, name: clubName })).toBeVisible();
  const clubUrl = page.url();

  await page.getByRole("button", { name: "Invite friends" }).click();
  const friends = page.getByRole("dialog", { name: "Invite friends" });
  await friends.getByRole("searchbox").fill("nobody by that name");
  await expect(friends.getByRole("button", { name: `Invite ${friend}` })).toHaveCount(0);
  await friends.getByRole("searchbox").fill(friend);
  const invited = page.waitForResponse(/clubs\.invite/);
  await friends.getByRole("button", { name: `Invite ${friend}` }).click();
  await invited;
  await expect(friends.getByText("Invited", { exact: true })).toBeVisible();

  await other.goto("/notifications?show=clubs");
  const invitations = other.getByRole("region", { name: "Invitations" });
  await expect(invitations).toContainText(clubName);
  await expect(invitations).toContainText(`Invited by ${host}`);
  await other.goto(clubUrl);
  await expect(other.getByText(`${host} invited you to this club`)).toBeVisible();
  await expect(other.getByRole("region", { name: "Members" })).toHaveCount(0);

  await other.goto("/notifications?show=clubs");
  const joined = other.waitForResponse(/clubs\.join/);
  await invitations.getByRole("button", { name: `Accept the invitation to ${clubName}` }).click();
  await joined;
  await expect(other.getByText(`You joined ${clubName}`)).toBeVisible();
  await other.goto(clubUrl);
  await expect(other.getByRole("button", { name: "Leave club" })).toBeVisible();
  await expect(other.getByText("2 members · Admin:")).toBeVisible();
  await other.close();
});
