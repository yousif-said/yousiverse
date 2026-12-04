import { findSignInCode, findSignInLink } from "./session";
import { expect, test } from "./test";

test("signs in with an emailed link, reaches Settings, and signs out", async ({ page }) => {
  const email = `e2e-${Date.now()}@example.com`;

  await page.goto("/settings/sign-in");
  await expect(page).toHaveURL("/sign-in?next=%2Fsettings%2Fsign-in");

  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send sign-in link" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await expect(page.getByText(email)).toBeVisible();
  // The form is gone, so the link cannot be asked for twice by accident.
  await expect(page.getByRole("button", { name: "Send sign-in link" })).toBeHidden();
  await expect(page.getByRole("button", { name: /Send again in \d+s/ })).toBeDisabled();

  let signInLink: string | undefined;
  await expect
    .poll(async () => {
      signInLink = await findSignInLink(email);
      return signInLink;
    })
    .toContain("/api/auth/magic-link/verify");
  await page.goto(signInLink as string);

  // Someone new is asked who they are, at the address they were going to, and then goes on.
  await expect(page).toHaveURL("/settings/sign-in");
  await page.getByLabel("First name").fill("Sign");
  await page.getByLabel("Username").fill(`signin_${Date.now().toString(36)}`);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Go to Yousiverse" }).click();
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  await expect(page.getByText(email)).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { level: 1, name: /One universe\./ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Send sign-in link" })).toBeVisible();

  await page.goto("/settings");
  await expect(page).toHaveURL("/sign-in?next=%2Fsettings");
});

test("signs in by typing the code from the email, and refuses a wrong one", async ({ page }) => {
  const email = `e2e-${Date.now()}-code@example.com`;
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send sign-in link" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();

  let code: string | undefined;
  await expect
    .poll(async () => {
      code = await findSignInCode(email);
      return code;
    })
    .toMatch(/^\d{6}$/);
  const wrong = code === "000000" ? "111111" : "000000";
  await page.getByLabel("Code from the email").fill(wrong);
  await page.getByRole("button", { name: "Sign in with code" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "That code did not work." }),
  ).toBeVisible();

  await page.getByLabel("Code from the email").fill(code as string);
  await page.getByRole("button", { name: "Sign in with code" }).click();
  // Someone new is asked who they are.
  await expect(page.getByRole("heading", { name: "Who are you here?" })).toBeVisible();
});

test("goes back to the form to use a different email", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(`e2e-${Date.now()}-other@example.com`);
  await page.getByRole("button", { name: "Send sign-in link" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();

  await page.getByRole("button", { name: "Use a different email" }).click();
  await expect(page.getByLabel("Email")).toHaveValue("");
  await expect(page.getByRole("button", { name: "Send sign-in link" })).toBeEnabled();
});
