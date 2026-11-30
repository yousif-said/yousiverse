import { signIn } from "./session";
import { expect, test } from "./test";

test("opens the help page from the sign-in page, without an account", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByRole("link", { name: "How it works" }).click();

  await expect(page).toHaveURL("/help");
  await expect(page.getByRole("heading", { level: 1, name: "How Yousiverse works" })).toBeVisible();
  // The sections are reached from the page's own menu, by keyboard as well as by pointer.
  const sections = page.getByRole("navigation", { name: "Help" });
  await sections.getByRole("link", { name: "Youniverses" }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/help#youniverses");
  await expect(page.getByRole("heading", { level: 2, name: "Youniverses" })).toBeInViewport();

  await page.getByRole("link", { name: "Sign in to start" }).click();
  await expect(page).toHaveURL("/");
});

test("opens the help page from the profile menu", async ({ page }) => {
  await signIn(page);

  await page.getByRole("button", { name: "Your profile, settings, and more" }).click();
  await page.getByRole("menuitem", { name: "Help" }).click();

  await expect(page).toHaveURL("/help");
  await expect(page.getByRole("heading", { level: 1, name: "How Yousiverse works" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in to start" })).toHaveCount(0);
});
