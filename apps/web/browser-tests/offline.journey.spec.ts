import { webRoutes } from "@bloom/contracts/web-routes";
import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import {
  askApi,
  askToRestore,
  cachedPaths,
  deployApp,
  failedInstall,
  keepCacheOfThisBuild,
  loseCachedFiles,
  nextWorkerWaiting,
  resumeApp,
  workerInControl,
} from "./deployed-app.ts";
import { test as journey } from "./journey.ts";

type App = Awaited<ReturnType<typeof deployApp>>;

const test = journey.extend<{
  app: App;
  goOffline: () => Promise<void>;
}>({
  serviceWorkers: "allow",
  app: async ({ browserName }, use, { project }) => {
    expect(browserName).toBe("webkit");
    const app = await deployApp(project.use.baseURL ?? "");
    await use(app);
    await app.close();
  },
  context: async ({ playwright }, use, testInfo) => {
    const context = await playwright.webkit.launchPersistentContext(
      testInfo.outputPath("profile"),
    );
    await use(context);
    await context.close();
  },
  baseURL: async ({ app }, use) => {
    await use(app.url);
  },
  goOffline: async ({ app, page, context, journeyChecks }, use) => {
    await use(async () => {
      await context.unroute("**/api/session/status");
      await page.goto("about:blank");
      app.state.reachable = false;
      await journeyChecks.goOffline();
    });
  },
});

const heading = (page: Page, name: string) =>
  page.getByRole("heading", { level: 1, name, exact: true });
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const offlineUse = (page: Page) =>
  page.getByRole("region", { name: "This app" }).getByRole("status");

test("an expired session cold starts offline into its history on every route", async ({
  page,
  seed,
  goOffline,
}) => {
  await page.clock.setFixedTime("2026-12-19T12:00:00");
  await seed(async (account) => [
    await account.recordPeriodStart({ start: "2026-12-18" }),
  ]);
  await page.goto("/settings");
  await expect(
    page.getByRole("button", { name: /^Sign in again/ }),
  ).toBeVisible();
  await expect(offlineUse(page)).toHaveText("Ready");
  await goOffline();

  for (const path of Object.values(webRoutes)) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
  await page.goto("/");
  await expect(heading(page, "Your period started December 18")).toBeVisible();
});

test("a period recorded after an offline cold start is saved", async ({
  page,
  seed,
  storage,
  goOffline,
}) => {
  await page.clock.setFixedTime("2026-12-19T12:00:00");
  await seed(() => Promise.resolve([]));
  await page.goto("/settings");
  await expect(offlineUse(page)).toHaveText("Ready");
  await goOffline();

  await page.goto("/");
  await button(page, "Record period").tap();
  await button(page, "Friday, December 18").tap();
  await button(page, "Save period").tap();
  await expect(heading(page, "Your period started December 18")).toBeVisible();
  expect(await storage()).toMatchObject({
    "bloom-account-account-test-1": {
      periods: [expect.objectContaining({ start: "2026-12-18" }) as unknown],
    },
  });
});

test("API and sign-in requests reach only the network, never a cache or the shell", async ({
  app,
  page,
  goOffline,
}) => {
  await page.goto("/");
  await workerInControl(page);
  await page.context().unroute("**/api/session/status");
  expect(await askApi(page)).toBe(200);
  expect(app.state.apiRequests).toContain("/api/session/status");
  expect(await cachedPaths(page)).not.toContainEqual(
    expect.stringMatching(/^\/api/),
  );

  await goOffline();
  for (const path of ["/api/auth/start", "/api/auth/callback?code=synthetic"])
    await expect(page.goto(path)).rejects.toThrow();
  await page.goto("/");
  expect(await askApi(page)).toBe("unreachable");
});

test("after an update, an offline cold start loads the new page with its own files", async ({
  app,
  page,
  goOffline,
}) => {
  const script = page.locator('script[type="module"]');
  await keepCacheOfThisBuild(page.context());
  await page.goto("/");
  await workerInControl(page);
  await expect(script).toHaveAttribute("src", /^\/assets\//);

  app.state.build = "next";
  expect(await nextWorkerWaiting(page)).toBe(true);
  await page.reload();
  await expect(script).toHaveAttribute("src", /^\/assets\//);
  await expect(heading(page, "Welcome to Bloom")).toBeVisible();

  await goOffline();
  await page.goto("/");
  await expect(script).toHaveAttribute("src", /^\/next\//);
  await expect(heading(page, "Welcome to Bloom")).toBeVisible();
});

async function openWithNextBuildWaiting(page: Page, app: App, path: string) {
  await page.goto(path);
  await workerInControl(page);
  app.state.build = "next";
  expect(await nextWorkerWaiting(page)).toBe(true);
  let loads = 0;
  page.on("load", () => {
    loads += 1;
  });
  return { loads: () => loads };
}

const script = (page: Page) => page.locator('script[type="module"]');

test("returning to the app with a new version waiting loads it once, on the same route", async ({
  app,
  page,
  seed,
}) => {
  await seed(() => Promise.resolve([]));
  const { loads } = await openWithNextBuildWaiting(page, app, "/settings");
  await expect(script(page)).toHaveAttribute("src", /^\/assets\//);

  const loaded = page.waitForEvent("load");
  await resumeApp(page);
  await loaded;
  await expect(script(page)).toHaveAttribute("src", /^\/next\//);
  await expect(heading(page, "Settings")).toBeVisible();
  await expect(page).toHaveURL("/settings");

  await resumeApp(page);
  await expect(offlineUse(page)).toHaveText("Ready");
  expect(loads()).toBe(1);
});

test("an unsaved edit stays through a return, and the return after its save loads the new version", async ({
  app,
  page,
  seed,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.setFixedTime("2026-12-19T12:00:00");
  await seed(() => Promise.resolve([]));
  const { loads } = await openWithNextBuildWaiting(page, app, "/");
  await button(page, "Record period").tap();
  await button(page, "Friday, December 18").tap();

  await resumeApp(page);
  expect(await nextWorkerWaiting(page)).toBe(true);
  await button(page, "Save period").tap();
  await expect(heading(page, "Your period started December 18")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(loads()).toBe(0);

  const loaded = page.waitForEvent("load");
  await resumeApp(page);
  await loaded;
  await expect(script(page)).toHaveAttribute("src", /^\/next\//);
  await expect(heading(page, "Your period started December 18")).toBeVisible();
});

test("with a second window open neither reloads, and closing it lets the next return load the new version", async ({
  app,
  context,
  page,
  seed,
}) => {
  await seed(() => Promise.resolve([]));
  const { loads } = await openWithNextBuildWaiting(page, app, "/settings");
  const second = await context.newPage();
  await second.goto("/settings");
  let secondLoads = 0;
  second.on("load", () => {
    secondLoads += 1;
  });

  for (const window of [page, second]) {
    await resumeApp(window);
    expect(await nextWorkerWaiting(window)).toBe(true);
    await window.getByRole("link", { name: "Today" }).tap();
    await expect(button(window, "Record period")).toBeVisible();
    await expect(script(window)).toHaveAttribute("src", /^\/assets\//);
  }
  expect([loads(), secondLoads]).toEqual([0, 0]);

  await second.close();
  const loaded = page.waitForEvent("load");
  await resumeApp(page);
  await loaded;
  await expect(script(page)).toHaveAttribute("src", /^\/next\//);
});

test("an interrupted download installs no worker, and the next resume completes it", async ({
  app,
  page,
  goOffline,
}) => {
  app.state.failing.add("/icons/icon-512.png");
  await page.goto("/");
  expect(await failedInstall(page)).toBe(true);

  app.state.failing.clear();
  await resumeApp(page);
  await workerInControl(page);
  await goOffline();
  await page.goto("/");
  await expect(heading(page, "Welcome to Bloom")).toBeVisible();
});

test("Try again restores files missing from the installed worker, only from its own version", async ({
  app,
  page,
  seed,
}) => {
  await seed(() => Promise.resolve([]));
  await page.goto("/settings");
  await expect(offlineUse(page)).toHaveText("Ready");
  const lost = ["/index.html", "/icons/icon-512.png"];
  await loseCachedFiles(page, lost);
  await resumeApp(page);
  await expect(offlineUse(page)).toHaveText("Not ready");

  app.state.build = "next";
  expect(await askToRestore(page)).toBe(false);
  expect(await cachedPaths(page)).not.toContain("/index.html");

  app.state.build = "current";
  await button(page, "Try again").tap();
  await expect(offlineUse(page)).toHaveText("Ready");
  expect(await cachedPaths(page)).toEqual(expect.arrayContaining(lost));
});

test("an install that meets the next build's page refuses it, so a rollback opens its own page", async ({
  app,
  page,
  seed,
}) => {
  await seed(() => Promise.resolve([]));
  const held = Promise.withResolvers<undefined>();
  app.state.held.set("/index.html", held.promise);
  await page.goto("/settings");
  await expect(offlineUse(page)).toHaveText("Getting ready");
  app.state.build = "next";
  held.resolve(undefined);
  await expect(offlineUse(page)).toHaveText("Not ready");

  app.state.build = "current";
  await button(page, "Try again").tap();
  await expect(offlineUse(page)).toHaveText("Ready");
  await page.reload();
  await expect(heading(page, "Settings")).toBeVisible();
});

test("Settings and logging save while preparation is pending and after it failed", async ({
  app,
  page,
  seed,
  storage,
}) => {
  await page.clock.setFixedTime("2026-12-19T12:00:00");
  await seed(() => Promise.resolve([]));
  const held = Promise.withResolvers<undefined>();
  app.state.held.set("/icons/icon-512.png", held.promise);
  app.state.failing.add("/icons/icon-512.png");
  await page.goto("/settings");
  await expect(offlineUse(page)).toHaveText("Getting ready");
  await page.getByRole("switch", { name: "Log sexual activity" }).tap();
  await expect(page.getByRole("switch", { checked: false })).toBeVisible();

  held.resolve(undefined);
  await expect(offlineUse(page)).toHaveText("Not ready");
  await page.getByRole("link", { name: "Today" }).tap();
  await button(page, "Record period").tap();
  await button(page, "Friday, December 18").tap();
  await button(page, "Save period").tap();
  await expect(heading(page, "Your period started December 18")).toBeVisible();
  expect(await storage()).toMatchObject({
    "bloom-account-account-test-1": {
      periods: [expect.objectContaining({ start: "2026-12-18" }) as unknown],
    },
  });
});
