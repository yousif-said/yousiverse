import type { Page } from "@playwright/test";
import { rate, signIn } from "./session";

async function andStore(page: Page, request: RegExp, action: Promise<unknown>) {
  const stored = page.waitForResponse(request);
  await action;
  await stored;
}

import { expect, test } from "./test";

test("suggests titles like one rated highly, and none before anything is rated", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/library");
  await page.getByRole("navigation").getByRole("link", { name: "For you" }).click();
  await expect(page).toHaveURL("/recommendations");
  await expect(page.getByRole("heading", { level: 1, name: "For you" })).toBeVisible();
  await expect(page.getByText("Rate a title 7 or higher to get suggestions")).toBeVisible();

  await page.goto("/books/OL20893680W");
  await rate(page, 6);
  await expect(page.getByRole("slider", { name: "Your rating" })).toHaveAttribute(
    "aria-valuenow",
    "8.5",
  );

  await page.goto("/recommendations");
  const row = page.getByRole("region", { name: "More by Susanna Clarke Piranesi" });
  await expect(row.getByRole("link", { name: "Piranesi" })).toHaveAttribute(
    "href",
    "/books/OL20893680W",
  );
  await expect(row.getByTitle("Your rating")).toContainText("8.5");
  await expect(row.getByRole("article")).toHaveCount(3);
  await expect(row.getByRole("article").filter({ hasText: "Piranesi" })).toHaveCount(0);
  await row.getByRole("link", { name: /Jonathan Strange and Mr\. Norrell/ }).click();
  await expect(page).toHaveURL("/books/OL5703422W");
});

test("opens all of a row, a page at a time, and comes back to the same place", async ({ page }) => {
  await signIn(page);
  await page.goto("/movies/603");
  await rate(page, 6);

  await page.goto("/recommendations");
  await page.getByRole("link", { name: "See all from The Matrix" }).click();
  await expect(page).toHaveURL(/\/recommendations\?show=[0-9a-f-]{36}$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Because you rated The Matrix" }),
  ).toBeVisible();
  await expect(page.getByRole("article").nth(6)).toBeVisible();
  await page.getByRole("main").getByRole("link", { name: "For you" }).click();
  await expect(page).toHaveURL("/recommendations");
});

test("hides a suggestion, and puts it back from the list of hidden titles", async ({ page }) => {
  await signIn(page);
  await page.goto("/books/OL20893680W");
  await rate(page, 6);

  await page.goto("/recommendations");
  const row = page.getByRole("region", { name: "More by Susanna Clarke Piranesi" });
  await expect(row.getByRole("article")).toHaveCount(3);
  await andStore(
    page,
    /recommendations\.hide/,
    row.getByRole("button", { name: "Don't suggest Jonathan Strange and Mr. Norrell" }).click(),
  );
  await expect(row.getByRole("article")).toHaveCount(2);
  await expect(row.getByRole("article").filter({ hasText: "Jonathan Strange" })).toHaveCount(0);

  await page.getByRole("link", { name: "Hidden suggestions" }).click();
  await expect(page).toHaveURL("/recommendations/hidden");
  const hidden = page.getByRole("main").getByRole("listitem");
  await expect(hidden).toHaveCount(1);
  await expect(hidden).toContainText("Jonathan Strange and Mr. Norrell");
  await andStore(
    page,
    /recommendations\.restore/,
    hidden.getByRole("button", { name: /Restore/ }).click(),
  );
  await expect(page.getByText("Nothing hidden")).toBeVisible();

  await page.goto("/recommendations");
  await expect(row.getByRole("article")).toHaveCount(3);
});

test("finds something for a group of friends: what they all want, then what they might like", async ({
  page,
  browser,
}) => {
  const stamp = Date.now().toString(36);
  const [me, friend] = [`us_one_${stamp}`, `us_two_${stamp}`];
  await signIn(page, undefined, { username: me, name: "First Friend" });
  const other = await browser.newPage();
  await signIn(other, undefined, { username: friend, name: "Second Friend" });

  await page.goto("/library");
  await page.getByRole("navigation").getByRole("link", { name: "For us", exact: true }).click();
  await expect(page).toHaveURL("/for-us");
  await expect(page.getByRole("heading", { name: "No friends yet" })).toBeVisible();

  await page.goto(`/u/${friend}`);
  await andStore(
    page,
    /follows\.follow/,
    page.getByRole("button", { name: "Follow", exact: true }).click(),
  );
  await other.goto(`/u/${me}`);
  await andStore(
    other,
    /follows\.follow/,
    other.getByRole("button", { name: "Follow back", exact: true }).click(),
  );

  for (const person of [page, other]) {
    await person.goto("/games/113112");
    await andStore(
      person,
      /library\.save/,
      person.getByRole("button", { name: "Want to play" }).click(),
    );
  }
  await page.goto("/movies/603");
  await andStore(
    page,
    /library\.save/,
    page.getByRole("button", { name: "Want to watch" }).click(),
  );
  await other.goto("/movies/603");
  await rate(other, 4);
  await page.goto("/books/OL20893680W");
  await rate(page, 6);
  await other.close();

  await page.goto("/for-us");
  await expect(page.getByText("Add a friend above")).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(0);
  await page
    .getByRole("navigation", { name: "Who it is for" })
    .getByRole("link", { name: /Second Friend/ })
    .click();
  await expect(page).toHaveURL(`/for-us?with=${friend}`);

  const wanted = page.getByRole("region", { name: "On your want lists" });
  await expect(wanted.getByRole("article")).toHaveCount(1);
  await expect(wanted.getByRole("article")).toContainText("Hades");
  await expect(wanted.getByRole("article")).toContainText("You both want it");
  await expect(page.getByRole("link", { name: "The Matrix", exact: true })).toHaveCount(0);
  const suggested = page.getByRole("region", { name: "You might both like" });
  await expect(suggested.getByText("Like Piranesi, which you rated 8.5").first()).toBeVisible();

  await page
    .getByRole("navigation", { name: "Who it is for" })
    .getByRole("link", { name: /Second Friend/ })
    .click();
  await expect(page).toHaveURL("/for-us");
  await expect(page.getByText("Add a friend above")).toBeVisible();
});
