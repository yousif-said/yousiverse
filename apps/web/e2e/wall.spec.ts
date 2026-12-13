import { signIn } from "./session";
import { expect, test } from "./test";

const SOME_ID = "0b0e7a52-2d0a-4d3e-9a43-0d6f3f1f6a11";

/** Every kind of page inside the app. A new page belongs here too. */
const INSIDE = [
  "/library",
  "/calendar",
  "/search?q=matrix",
  "/people",
  "/lists",
  `/lists/${SOME_ID}`,
  "/clubs",
  `/clubs/${SOME_ID}`,
  `/clubs/${SOME_ID}/discussions/${SOME_ID}`,
  "/youniverses",
  `/youniverses/${SOME_ID}`,
  "/recommendations",
  "/recommendations/hidden",
  "/discover",
  "/for-us",
  "/creators/person/9340",
  "/creators/author/OL1387961A",
  "/creators/author/Susanna%20Clarke",
  "/notifications",
  "/import",
  `/import/${SOME_ID}`,
  "/settings",
  "/settings/data",
  "/admin",
  "/admin/links",
  "/admin/reports",
  "/admin/reviewers",
  "/movies/603",
  "/tv/95396",
  "/tv/95396/seasons/1",
  "/tv/95396/seasons/1/episodes/1",
  "/games/113112",
  "/books/OL20893680W",
  "/u/somebody",
  "/u/somebody?people=followers",
];

test("sends someone without an account to sign in from every page", async ({ page }) => {
  // One visit for every kind of page there is, which is more than a usual test makes.
  test.slow();
  for (const path of INSIDE) {
    await page.goto(path);
    await expect(page, path).toHaveURL(`/sign-in?next=${encodeURIComponent(path)}`);
  }
  await expect(page.getByRole("heading", { level: 1 })).toContainText("One universe.");
  await expect(page.getByRole("navigation")).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Browse without/ })).toHaveCount(0);
});

test("answers no question from the API without an account", async ({ request }) => {
  for (const procedure of ["media.shelf", "links.universes", "clubs.discover"]) {
    expect((await request.get(`/api/trpc/${procedure}`)).status(), procedure).toBe(401);
  }
});

test("keeps the privacy, help, credits, and unsubscribe pages open", async ({ page }) => {
  await page.goto("/privacy");
  await expect(page.getByRole("heading", { level: 1, name: "Privacy" })).toBeVisible();
  await page.getByRole("link", { name: "Yousiverse" }).first().click();
  await expect(page).toHaveURL("/");

  await page.goto("/alerts/unsubscribe");
  await expect(page.getByRole("heading", { level: 1, name: "Stop alert emails" })).toBeVisible();

  await page.goto("/help");
  await expect(page.getByRole("heading", { level: 1, name: "How Yousiverse works" })).toBeVisible();

  await page.goto("/credits");
  await expect(page.getByRole("heading", { level: 1, name: "Credits" })).toBeVisible();
  await expect(page.getByText("This product uses the TMDB API")).toBeVisible();
});

test("sends the old Account addresses on to Settings", async ({ page }) => {
  await page.goto("/account/data");
  await expect(page).toHaveURL(`/sign-in?next=${encodeURIComponent("/settings/data")}`);

  await signIn(page);
  await page.goto("/account");
  await expect(page).toHaveURL("/settings");
  await page.goto("/account/subscriptions");
  await expect(page).toHaveURL("/settings/subscriptions");
  await expect(page.getByRole("heading", { level: 2, name: "Subscriptions" })).toBeVisible();
});

test("shows a shared title's name and artwork to a link preview, and nothing more", async ({
  page,
  browser,
}) => {
  // Someone with an account has opened the title, so it is stored.
  await signIn(page);
  await page.goto("/movies/603");
  await expect(page.getByRole("heading", { level: 1, name: "The Matrix" })).toBeVisible();

  const stranger = await browser.newContext();
  const shared = await stranger.request.get("/movies/603");
  expect(new URL(shared.url()).pathname).toBe("/sign-in");
  const html = await shared.text();
  expect(html).toMatch(/<meta property="og:title" content="The Matrix"/);
  expect(html).toMatch(/<meta property="og:image" content="https:\/\/image\.tmdb\.org[^"]+"/);
  expect(html).not.toContain("Where to watch");

  // A title nobody has opened has nothing to show, and is not fetched for a stranger.
  const unknown = await stranger.request.get("/movies/999999998");
  expect(await unknown.text()).not.toMatch(/property="og:image" content="https:\/\/image\.tmdb/);
  await stranger.close();
});

test("tells a link preview what kind of page a shared club, profile, or list is, and no more", async ({
  browser,
}) => {
  const stranger = await browser.newContext();
  const kinds = [
    ["/clubs/00000000-0000-4000-8000-000000000000?invite=abc", "Join this club on Yousiverse"],
    ["/u/somebody", "A profile on Yousiverse"],
    ["/lists/00000000-0000-4000-8000-000000000000", "A list on Yousiverse"],
  ] as const;
  for (const [path, words] of kinds) {
    const shared = await stranger.request.get(path);
    expect(new URL(shared.url()).pathname).toBe("/sign-in");
    const html = await shared.text();
    expect(html).toContain(`<meta property="og:title" content="${words}"`);
    expect(html).toMatch(/<meta property="og:image" content="[^"]*\/preview"/);
  }
  // The pages that list them are not something anyone shares.
  const all = await stranger.request.get("/clubs");
  expect(await all.text()).not.toContain("Join this club");
  await stranger.close();
});
