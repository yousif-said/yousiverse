import { openReviews, setDial, signIn } from "./session";
import { expect, test } from "./test";

test("asks someone new for a name and a username before anything else", async ({
  page,
  browser,
}) => {
  await signIn(page, undefined, { setUp: false });
  const username = `e2e_${Date.now().toString(36)}`;
  const body = `Credited review ${username}`;

  // Every page shows the step until it is done.
  await page.goto("/library");
  await expect(page.getByRole("heading", { name: "Who are you here?" })).toBeVisible();
  await page.getByLabel("Username").fill(username.toUpperCase());
  await page.getByLabel("Last name").fill("Tester");
  // A first name is required; a last name is not.
  await page.getByLabel("First name").fill("");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Who are you here?" })).toBeVisible();
  await page.getByLabel("First name").fill("Eve");
  await page.getByRole("button", { name: "Continue" }).click();

  // Then, once and only if they like, the streaming services they pay for.
  await expect(page.getByRole("heading", { name: "Select your subscriptions" })).toBeVisible();
  const stored = page.waitForResponse(/subscriptions\.set/);
  await page.getByRole("button", { name: "Netflix", exact: true }).click();
  await stored;
  await page.getByRole("button", { name: "Go to Yousiverse" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Your library" })).toBeVisible();
  await page.goto("/settings/subscriptions");
  await expect(page.getByRole("button", { name: "Netflix", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await page.goto("/settings");
  await expect(page.getByLabel("Username")).toHaveValue(username);
  await expect(page.getByLabel("First name")).toHaveValue("Eve");
  await expect(page.getByLabel("Last name")).toHaveValue("Tester");

  // What they post is credited to them.
  await page.goto("/games/113112");
  await setDial(page, 8);
  await page.getByLabel("Your review").fill(body);
  await page.getByRole("button", { name: "Post review" }).click();
  // Their first save, so it asks who should see what they add.
  await page.getByRole("button", { name: "Save and continue" }).click();
  await expect(page.getByRole("heading", { name: "Your review", exact: true })).toBeVisible();
  const visitor = await browser.newPage();
  await signIn(visitor);
  await visitor.goto("/games/113112");
  await openReviews(visitor);
  await expect(visitor.getByRole("listitem").filter({ hasText: body })).toContainText(username);
  await visitor.close();
});

test("refuses a username that someone else has", async ({ page, browser }) => {
  const username = `taken_${Date.now().toString(36)}`;
  await signIn(page, undefined, { username, name: "First" });

  const context = await browser.newContext();
  const second = await context.newPage();
  await second.route(
    (url) => url.hostname !== "localhost",
    (route) => route.abort(),
  );
  await signIn(second, undefined, { setUp: false });
  await second.getByLabel("First name").fill("Second");
  await second.getByLabel("Username").fill(username);
  await second.getByRole("button", { name: "Continue" }).click();
  await expect(second.getByText("That username is taken. Try another.")).toBeVisible();
  await context.close();
});

test("deletes an account after typing the word, and signs the person out", async ({ page }) => {
  await signIn(page);
  await page.goto("/settings/sign-in");
  await page.getByRole("button", { name: "Delete account" }).click();

  const dialog = page.getByRole("dialog", { name: "Delete your account?" });
  const confirm = dialog.getByRole("button", { name: "Delete my account" });
  await expect(confirm).toBeDisabled();
  await dialog.getByLabel("Type “delete” to confirm").fill("delete");
  await confirm.click();

  await expect(page.getByRole("button", { name: "Send sign-in link" })).toBeVisible();
  await page.goto("/settings");
  await expect(page).toHaveURL("/sign-in?next=%2Fsettings");
});

test("chooses a drawing as a picture, shown on the profile, and goes back to initials", async ({
  page,
}) => {
  const username = `pic_${Date.now().toString(36)}`;
  await signIn(page, undefined, { username, name: "Pia Picture" });
  await page.goto("/settings");

  await page.getByRole("button", { name: "Change picture" }).click();
  const dialog = page.getByRole("dialog", { name: "Your picture" });
  await expect(dialog.getByRole("button", { name: "Save picture" })).toBeDisabled();
  // The drawings are radio buttons: arrow keys move between them. A person clicks the drawing,
  // which is the radio button's label.
  await dialog
    .locator("label")
    .filter({ has: page.getByRole("radio", { name: "Detective" }) })
    .click();
  await expect(dialog.getByRole("radio", { name: "Detective" })).toBeChecked();
  await page.keyboard.press("ArrowRight");
  await expect(dialog.getByRole("radio", { name: "Astronaut" })).toBeChecked();
  await dialog.getByRole("button", { name: "Save picture" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Picture saved." })).toBeVisible();

  await page.goto(`/u/${username}`);
  await expect(page.locator(".prof .av--art svg")).toBeVisible();

  await page.goto("/settings");
  await page.getByRole("button", { name: "Change picture" }).click();
  await dialog.getByRole("button", { name: "Initials" }).click();
  await dialog.getByRole("button", { name: "Save picture" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Picture saved." })).toBeVisible();
  await page.goto(`/u/${username}`);
  await expect(page.locator(".prof .av")).toHaveText("PP");
});
