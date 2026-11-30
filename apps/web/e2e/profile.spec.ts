import { signIn } from "./session";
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
  await expect(page.getByRole("heading", { level: 1, name: "Library" })).toBeVisible();

  await page.goto("/settings");
  await expect(page.getByLabel("Username")).toHaveValue(username);
  await expect(page.getByLabel("First name")).toHaveValue("Eve");
  await expect(page.getByLabel("Last name")).toHaveValue("Tester");

  // What they post is credited to them.
  await page.goto("/games/113112");
  await page.getByLabel("Your review").fill(body);
  await page.getByRole("button", { name: "Post review" }).click();
  await expect(page.getByRole("heading", { name: "Your review", exact: true })).toBeVisible();
  const visitor = await browser.newPage();
  await signIn(visitor);
  await visitor.goto("/games/113112");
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
