import { signIn } from "./session";
import { expect, test } from "./test";

test("shows the front door to a visitor, with the sign-in form and no shell", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Everything you watch, play, and read. Your youniverse.",
  );
  await expect(page.getByLabel("Email")).toBeVisible();
  await expect(page.getByRole("button", { name: "Send sign-in link" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in" })).toHaveCount(0);
  await expect(page.getByRole("navigation")).toHaveCount(0);
});

test("greets a new account with ways to start, then switches theme", async ({ page }) => {
  await signIn(page);

  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    /^Good (morning|afternoon|evening)[,.]/,
  );
  await expect(page.getByRole("link", { name: "Search the catalog" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Import your history" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Take the tour" })).toBeVisible();

  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.getByRole("button", { name: "Your profile, settings, and more" }).click();
  await page.getByRole("menuitem", { name: "Switch to day" }).click();
  await expect(page.locator("html")).not.toHaveClass(/dark/);

  await page.getByRole("button", { name: "Your profile, settings, and more" }).click();
  await expect(page.getByRole("menuitem", { name: "Switch to night" })).toBeVisible();
});

test("searches from the sidebar's palette", async ({ page }) => {
  await signIn(page);

  await page.getByRole("button", { name: "Search" }).click();
  const palette = page.getByRole("dialog", { name: "Search" });
  const field = palette.getByRole("combobox", { name: "Search" });
  await expect(field).toBeDisabled();
  await palette.getByRole("button", { name: "All titles" }).click();
  await field.fill("severance");
  const show = palette.getByRole("option", { name: /^Severance Show · 2022/ });
  await expect(show).toHaveAttribute("aria-selected", "false");
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL("/search?q=severance");
  await expect(palette).toBeHidden();
  await expect(
    page
      .getByRole("link", { name: "Severance", exact: true })
      .and(page.locator('[href^="/tv/"]'))
      .first(),
  ).toBeVisible();
});

test("opens a result with the arrow keys, and searches for creators or users instead", async ({
  page,
}) => {
  await signIn(page);

  await page.keyboard.press("/");
  const palette = page.getByRole("dialog", { name: "Search" });
  await palette.getByRole("button", { name: "All titles" }).click();
  await palette.getByRole("combobox", { name: "Search" }).fill("severance");
  await expect(palette.getByRole("option").first()).toBeVisible();
  await page.keyboard.press("ArrowDown");
  const first = palette.getByRole("option").first();
  await expect(first).toHaveAttribute("aria-selected", "true");
  const href = await first.getAttribute("href");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(href ?? "");

  await page.goBack();
  await expect(palette.getByRole("combobox", { name: "Search" })).toHaveValue("severance");
  await expect(palette.getByRole("option").first()).toBeVisible();

  await palette.getByRole("button", { name: "Creators" }).click();
  await palette.getByRole("combobox", { name: "Search" }).fill("lana wachowski");
  await expect(palette.getByRole("option", { name: /^Lana Wachowski Director/ })).toBeVisible();
  await palette.getByRole("link", { name: "See all results" }).click();
  await expect(page).toHaveURL("/search?q=lana+wachowski&type=creators");
  await expect(page.getByRole("region", { name: "Creators" })).toContainText("Lana Wachowski");

  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await palette.getByRole("button", { name: "Users" }).click();
  await expect(page).toHaveURL(/\/people/);
  await expect(page.getByRole("searchbox", { name: "Search users" })).toBeFocused();
});
