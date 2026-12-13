import { signIn } from "./session";
import { expect, test } from "./test";

test("shows the front door to a visitor, with the sign-in form and no shell", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Everything you watch, play, and read. One universe.",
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
  await field.fill("severance");
  // Nothing is chosen until an arrow key chooses it, so Enter is a search, not the first title.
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
  await palette.getByRole("combobox", { name: "Search" }).fill("severance");
  await expect(palette.getByRole("option").first()).toBeVisible();
  await page.keyboard.press("ArrowDown");
  const first = palette.getByRole("option").first();
  await expect(first).toHaveAttribute("aria-selected", "true");
  const href = await first.getAttribute("href");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(href ?? "");

  await page.keyboard.press("/");
  await palette.getByRole("combobox", { name: "Search" }).fill("lana wachowski");
  const seeAll = palette.getByRole("navigation", { name: "Search for “lana wachowski”" });
  await expect(seeAll.getByRole("link", { name: "Users" })).toHaveAttribute(
    "href",
    "/people?q=lana%20wachowski",
  );
  await seeAll.getByRole("link", { name: "Creators" }).click();
  await expect(page).toHaveURL("/search?q=lana+wachowski&type=creators");
  await expect(page.getByRole("region", { name: "Creators" })).toContainText("Lana Wachowski");
});
