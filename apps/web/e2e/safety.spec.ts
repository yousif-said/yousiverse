import { confirm, findConfirmEmailLink, finish, signIn } from "./session";
import { expect, test } from "./test";

const OWNER = "e2e-reviewer@example.com";

test("blocks a person, which hides each from the other, and unblocks them", async ({
  page,
  browser,
}) => {
  const stamp = Date.now().toString(36);
  const [ada, grace] = [`blocker_${stamp}`, `blocked_${stamp}`];
  await signIn(page, undefined, { username: ada, name: "Ada Blocker" });
  const other = await browser.newPage();
  await signIn(other, undefined, { username: grace, name: "Grace Blocked" });

  await page.goto(`/u/${grace}`);
  await page.getByRole("button", { name: "More about Grace Blocked" }).click();
  await page.getByRole("menuitem", { name: "Block" }).click();
  const dialog = page.getByRole("dialog", { name: "Block Grace Blocked?" });
  await dialog.getByRole("button", { name: "Block" }).click();
  await expect(page).toHaveURL("/people");

  expect((await page.goto(`/u/${grace}`))?.status()).toBe(404);
  expect((await other.goto(`/u/${ada}`))?.status()).toBe(404);

  await page.goto("/settings/blocked");
  const blocked = page.getByRole("region", { name: "Blocked" });
  await expect(blocked).toContainText("Grace Blocked");
  await blocked.getByRole("button", { name: "Unblock Grace Blocked" }).click();
  await expect(blocked).toContainText("No blocked users");
  expect((await other.goto(`/u/${ada}`))?.status()).toBe(200);
  await other.close();
});

test("reports a person to the reviewers, and the owner chooses who reviews", async ({
  page,
  browser,
}) => {
  const stamp = Date.now().toString(36);
  const [reporter, reported] = [`reporter_${stamp}`, `reported_${stamp}`];
  const reason = `Unkind in a club ${stamp}`;
  await signIn(page, undefined, { username: reporter, name: "Rae Reporter" });
  const other = await browser.newPage();
  await signIn(other, undefined, { username: reported, name: "Rex Reported" });

  await page.goto(`/u/${reported}`);
  await page.getByRole("button", { name: "More about Rex Reported" }).click();
  await page.getByRole("menuitem", { name: "Report" }).click();
  const dialog = page.getByRole("dialog", { name: "Report Rex Reported" });
  await dialog.getByLabel("What is wrong?").fill(reason);
  await dialog.getByRole("button", { name: "Send report" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Report sent." })).toBeVisible();

  expect((await page.goto("/admin/reports"))?.status()).toBe(404);

  const ownerContext = await browser.newContext();
  const owner = await ownerContext.newPage();
  await signIn(owner, OWNER);
  await owner.getByRole("link", { name: /^Moderation/ }).click();
  await owner.getByRole("link", { name: /Handle reports/ }).click();
  const report = owner
    .getByRole("list", { name: /(Open|Resolved) reports/ })
    .locator("> li")
    .filter({ hasText: reason });
  await expect(report).toContainText(`@${reported}`);
  await expect(report).toContainText(reporter);
  await report.getByRole("button", { name: "No action" }).click();
  await expect(report).toHaveCount(0);
  await owner.getByRole("link", { name: "Resolved" }).click();
  await expect(report).toContainText("No action taken");

  await owner.goto("/admin/reports?view=suspended");
  await owner.getByLabel("Suspend a user").fill(reported);
  await owner.getByRole("button", { name: "Suspend", exact: true }).click();
  await confirm(owner, "Suspend");
  const lift = owner.getByRole("button", { name: "Lift the suspension of Rex Reported" });
  await expect(lift).toBeVisible();
  await other.goto("/library");
  await expect(other.getByRole("heading", { level: 1 })).toHaveText("Your account is suspended");
  expect((await page.goto(`/u/${reported}`))?.status()).toBe(404);
  await lift.click();
  await confirm(owner, "Lift");
  await expect(lift).toHaveCount(0);
  await other.goto("/library");
  await expect(other).toHaveURL("/library");

  await owner.goto("/admin/reviewers");
  await owner.getByLabel("Add a reviewer").fill(reported);
  await owner.getByRole("button", { name: "Add" }).click();
  await expect(owner.getByRole("main")).toContainText("Rex Reported");
  await other.goto("/admin");
  await expect(other.getByRole("heading", { level: 1, name: "Moderation" })).toBeVisible();
  await expect(other.getByRole("link", { name: /Choose reviewers/ })).toHaveCount(0);
  expect((await other.goto("/admin/reviewers"))?.status()).toBe(404);

  await owner.getByRole("button", { name: "Remove Rex Reported as a reviewer" }).click();
  await expect(owner.getByRole("main")).not.toContainText("Rex Reported");
  expect((await other.goto("/admin"))?.status()).toBe(404);
  await ownerContext.close();
  await other.close();
});

test("downloads a person's own data, and only for them", async ({ page, browser }) => {
  const username = `export_${Date.now().toString(36)}`;
  await signIn(page, undefined, { username, name: "Ex Porter" });
  await page.goto("/movies/603");
  await finish(page, "Watched");

  await page.goto("/settings/data");
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download JSON" }).click();
  expect((await download).suggestedFilename()).toMatch(/^yousiverse-\d{4}-\d\d-\d\d\.json$/);

  const exported = await (await page.request.get("/settings/export")).json();
  expect(exported.profile).toMatchObject({ username, firstName: "Ex", lastName: "Porter" });
  expect(exported.library).toMatchObject([{ title: "The Matrix", status: "finished" }]);

  const visitor = await browser.newContext();
  expect((await visitor.request.get("/settings/export")).status()).toBe(401);
  await visitor.close();
});

test("changes the sign-in email once the new address is confirmed", async ({ page }) => {
  await signIn(page);
  const newEmail = `e2e-new-${Date.now()}@example.com`;

  await page.goto("/settings/sign-in");
  await page.getByLabel("Change your email").fill(newEmail);
  await page.getByRole("button", { name: "Send link" }).click();
  await expect(page.getByRole("status").filter({ hasText: newEmail })).toBeVisible();
  await page.reload();
  await expect(page.getByText(newEmail)).toHaveCount(0);

  let link: string | undefined;
  await expect
    .poll(async () => {
      link = await findConfirmEmailLink(newEmail);
      return link;
    })
    .toContain("/api/auth/verify-email");
  await page.goto(link as string);
  await expect(page).toHaveURL("/settings/sign-in");
  await expect(page.getByText(newEmail)).toBeVisible();
});
