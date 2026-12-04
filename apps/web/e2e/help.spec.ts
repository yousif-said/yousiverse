import { signIn } from "./session";
import { expect, test } from "./test";

test("shows the tour as the help page, without an account", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByRole("link", { name: "How it works" }).click();

  await expect(page).toHaveURL("/help");
  await expect(page.getByRole("heading", { level: 1, name: "How Yousiverse works" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Step 1 of 11" })).toBeVisible();
  // Trying a step needs an account, so the page only describes it.
  await expect(page.getByRole("link", { name: "Search the catalog" })).toHaveCount(0);

  // Each step has its own address, reached by keyboard as well as by pointer.
  await page.getByRole("button", { name: "Step 6: Youniverses" }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/help#youniverses");
  await expect(page.getByRole("heading", { level: 2, name: "Youniverses" })).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("region", { name: "Step 7 of 11" })).toBeVisible();
  await page.goto("/help#lists");
  await expect(page.getByRole("heading", { level: 2, name: "Lists" })).toBeVisible();

  await page.getByRole("button", { name: "Step 11: Calendar and alerts" }).click();
  await page.getByRole("link", { name: "Sign in to start" }).click();
  await expect(page).toHaveURL("/");
});

test("opens the tour from Help in the profile menu", async ({ page }) => {
  await signIn(page);

  await page.getByRole("button", { name: "Your profile, settings, and more" }).click();
  await page.getByRole("menuitem", { name: "Help" }).click();

  const tour = page.getByRole("dialog", { name: "Tour of Yousiverse" });
  await expect(tour.getByRole("heading", { name: "Find anything" })).toBeVisible();
  await tour.getByRole("button", { name: "Close the tour" }).click();
  await expect(tour).toBeHidden();
});

test("opens the tour by itself once on Home, and leads back to it after trying a step", async ({
  page,
}) => {
  await signIn(page, undefined, { tour: true });

  const tour = page.getByRole("dialog", { name: "Tour of Yousiverse" });
  await expect(tour.getByRole("region", { name: "Step 1 of 11" })).toBeVisible();
  await expect(tour.getByRole("heading", { name: "Find anything" })).toBeVisible();
  await expect(tour.getByRole("button", { name: "Next" })).toBeFocused();

  // Arrow keys move between steps, and the dots say which one is open.
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(tour.getByRole("heading", { name: "Rate what you finish" })).toBeVisible();
  await expect(tour.getByRole("button", { name: "Step 3: Rate what you finish" })).toHaveAttribute(
    "aria-current",
    "step",
  );
  await page.keyboard.press("ArrowLeft");
  await expect(tour.getByRole("region", { name: "Step 2 of 11" })).toBeVisible();

  // Trying a step out leaves a way back to exactly that step.
  await tour.getByRole("link", { name: "Open your library" }).click();
  await expect(page).toHaveURL("/library");
  await expect(tour).toBeHidden();
  const back = page.getByRole("button", { name: "Back to the tour · step 2 of 11" });
  await back.click();
  await expect(tour.getByRole("heading", { name: "Your library" })).toBeVisible();
  await expect(back).toBeHidden();

  // The way back can be put away, too.
  for (let next = 0; next < 3; next++) await tour.getByRole("button", { name: "Next" }).click();
  await tour.getByRole("link", { name: "See your lists" }).click();
  await expect(page).toHaveURL("/lists");
  await page.getByRole("button", { name: "Dismiss the way back to the tour" }).click();
  await expect(page.getByRole("button", { name: /^Back to the tour/ })).toHaveCount(0);

  // Seen once is enough: Home no longer opens it.
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(tour).toHaveCount(0);
});

test("opens the tour from Help on any page and closes it with Escape", async ({ page }) => {
  await signIn(page);
  await page.goto("/library");

  await page.getByRole("button", { name: "Your profile, settings, and more" }).click();
  await page.getByRole("menuitem", { name: "Help" }).click();
  const tour = page.getByRole("dialog", { name: "Tour of Yousiverse" });
  await expect(tour.getByRole("heading", { name: "Find anything" })).toBeVisible();

  await tour.getByRole("button", { name: "Step 11: Calendar and alerts" }).click();
  await expect(tour.getByRole("button", { name: "Done" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(tour).toBeHidden();
});
