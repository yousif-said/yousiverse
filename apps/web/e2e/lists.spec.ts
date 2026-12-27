import type { Page } from "@playwright/test";
import { confirm, signIn } from "./session";
import { expect, test } from "./test";

async function addToList(page: Page, path: string, listName: string) {
  await page.goto(path);
  await page.getByRole("button", { name: "Add to a list" }).click();
  await page.getByRole("checkbox", { name: new RegExp(`^${listName}`) }).click();
  const stored = page.waitForResponse(/lists\.addItem/);
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await stored;
}

test("makes a list, fills it from title pages, shares it, then hides and deletes it", async ({
  page,
  browser,
}) => {
  const listMaker = `lists_${Date.now().toString(36)}`;
  await signIn(page, undefined, { username: listMaker });
  await page.goto("/lists");
  await expect(page.getByText("No lists yet")).toBeVisible();

  await page.getByRole("button", { name: "New list" }).first().click();
  await page.getByRole("dialog", { name: "New list" }).getByLabel("Name").fill("Weekend picks");
  await page.getByRole("button", { name: "Create list" }).click();
  await expect(page).toHaveURL(/\/lists\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { level: 1, name: "Weekend picks" })).toBeVisible();
  await expect(page.getByText("This list is empty")).toBeVisible();
  const listUrl = page.url();

  await addToList(page, "/games/113112", "Weekend picks");
  await addToList(page, "/movies/603", "Weekend picks");
  await page.getByRole("button", { name: "Add to a list" }).click();
  await expect(page.getByRole("checkbox", { name: /^Weekend picks/ })).toBeChecked();
  await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();

  await page.goto("/lists");
  await page
    .getByRole("region", { name: "Your lists" })
    .getByRole("link", { name: /Weekend picks.*2 titles/ })
    .click();
  const titles = page.getByRole("main").getByRole("listitem");
  await expect(titles).toHaveCount(2);
  await expect(titles.first()).toContainText("Hades");
  await expect(titles.last()).toContainText("The Matrix");

  const moved = page.waitForResponse(/lists\.reorder/);
  await page.getByRole("button", { name: "Move The Matrix, number 2" }).press("ArrowUp");
  await moved;
  await expect(titles.first()).toContainText("The Matrix");
  await page.reload();
  await expect(titles.first()).toContainText("The Matrix");

  const visitor = await browser.newPage();
  await signIn(visitor);
  await visitor.goto(listUrl);
  await expect(visitor.getByText(new RegExp(`By\\s*${listMaker}`))).toBeVisible();
  await expect(visitor.getByRole("main").getByRole("listitem")).toHaveCount(2);
  await expect(visitor.getByRole("button", { name: "Edit list" })).toHaveCount(0);
  await expect(visitor.getByRole("button", { name: /Remove/ })).toHaveCount(0);

  await page.getByRole("button", { name: "Remove Hades from this list" }).click();
  await expect(titles).toHaveCount(1);

  await page.getByRole("button", { name: "Edit list" }).click();
  const editor = page.getByRole("dialog", { name: "Edit list" });
  await editor.getByLabel("Name").fill("Saturday picks");
  await editor.getByLabel(/Description/).fill("For a slow weekend.");
  await editor
    .getByRole("group", { name: "Who can see it" })
    .getByRole("button", { name: "Only you" })
    .click();
  await editor.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Saturday picks" })).toBeVisible();
  await expect(page.getByText("Your list")).toBeVisible();
  await expect(page.getByRole("main").locator(".chip", { hasText: "Only you" })).toBeVisible();
  await expect(page.getByText("For a slow weekend.").first()).toBeVisible();

  const hidden = await visitor.reload();
  expect(hidden?.status()).toBe(404);
  await visitor.close();

  await page.getByRole("button", { name: "Edit list" }).click();
  await page.getByRole("button", { name: "Delete list" }).click();
  await confirm(page, "Delete list");
  await expect(page).toHaveURL("/lists");
  await expect(page.getByText("No lists yet")).toBeVisible();
});

test("makes a list for books only, fills it by searching, and keeps other kinds out", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/lists");
  await page.getByRole("button", { name: "New list" }).first().click();
  const form = page.getByRole("dialog", { name: "New list" });
  await form.getByLabel("Name").fill("Books to finish");
  await form.getByRole("button", { name: "Books", exact: true }).click();
  await form.getByRole("button", { name: "Create list" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Books to finish" })).toBeVisible();

  await page.getByRole("button", { name: "Add titles" }).click();
  const search = page.getByRole("dialog", { name: "Add titles" });
  await search.getByLabel("Search for a title").fill("piranesi");
  const added = page.waitForResponse(/lists\.addFound/);
  await search.getByRole("button", { name: "Add Piranesi", exact: true }).first().click();
  await added;
  await expect(search.getByText("Added", { exact: true }).first()).toBeVisible();
  await search.getByRole("button", { name: "Done" }).click();
  const titles = page.getByRole("main").getByRole("listitem");
  await expect(titles).toHaveCount(1);
  await expect(titles).toContainText("Piranesi");

  await page.goto("/movies/603");
  await page.getByRole("button", { name: "Add to a list" }).click();
  const choice = page.getByRole("checkbox", { name: /^Books to finish/ });
  await expect(choice).toBeDisabled();
  await expect(page.getByRole("dialog").getByText("Not for movies")).toBeVisible();
});
