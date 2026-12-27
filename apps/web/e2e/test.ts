import { type Browser, test as base, type Page } from "@playwright/test";

export { expect } from "@playwright/test";

const cpuSlowdown = Number(process.env.E2E_CPU_SLOWDOWN ?? 1);

async function waitUntilInteractive(page: Page): Promise<void> {
  await page.waitForFunction(() =>
    [...document.querySelectorAll("button, input, select, textarea")].every((control) =>
      Object.keys(control).some((key) => key.startsWith("__reactProps$")),
    ),
  );
}

async function prepare(page: Page): Promise<Page> {
  await page.route(
    (url) => url.hostname !== "localhost",
    (route) => route.abort(),
  );
  const isChromium = page.context().browser()?.browserType().name() === "chromium";
  if (cpuSlowdown > 1 && isChromium) {
    const session = await page.context().newCDPSession(page);
    await session.send("Emulation.setCPUThrottlingRate", { rate: cpuSlowdown });
  }

  const goto = page.goto.bind(page);
  page.goto = async (...args) => {
    const response = await goto(...args);
    await waitUntilInteractive(page);
    return response;
  };
  const reload = page.reload.bind(page);
  page.reload = async (...args) => {
    const response = await reload(...args);
    await waitUntilInteractive(page);
    return response;
  };
  return page;
}

export const test = base.extend<object, { browser: Browser }>({
  page: async ({ page }, use) => {
    await use(await prepare(page));
  },
  browser: [
    async ({ browser }, use) => {
      const newPage = browser.newPage.bind(browser);
      browser.newPage = async (...args) => prepare(await newPage(...args));
      await use(browser);
    },
    { scope: "worker" },
  ],
});
