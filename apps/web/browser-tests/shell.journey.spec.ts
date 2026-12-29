import { expect } from "@playwright/test";
import type { Locator, Page, Request } from "@playwright/test";
import { type Seed, test } from "./journey.ts";

const views = [
  { name: "Calendar", title: "June 2026" },
  { name: "Insights", title: "Insights" },
  { name: "Today", title: "Your period started June 14" },
  { name: "Settings", title: "Settings" },
  { name: "Today", title: "Your period started June 14" },
];
const seedStart: Seed = async (account) => [
  await account.recordPeriodStart({ start: "2026-06-14" }),
];

const linkOn = (page: Page) => (name: string) =>
  page.getByRole("link", { name, exact: true });
const headingOn = (page: Page) => (name: string) =>
  page.getByRole("heading", { level: 1, name, exact: true });

test("the shell opens every view by touch, and Calendar survives a reload", async ({
  page,
  seed,
  storage,
}) => {
  await page.clock.setFixedTime("2026-06-20T12:00:00");
  await seed(seedStart);
  const link = linkOn(page);
  const heading = headingOn(page);

  await page.goto("/");
  for (const { name, title } of views) {
    await link(name).tap();
    await expect(heading(title)).toBeVisible();
  }

  await link("Calendar").tap();
  await expect(heading("June 2026")).toBeVisible();
  await page.reload();

  await expect(heading("June 2026")).toBeVisible();
  await expect(page).toHaveURL("/calendar");
  expect(await storage()).toMatchObject({
    "bloom-account-account-test-1": { periods: [{ start: "2026-06-14" }] },
  });
});

test("the shell opens every view by keyboard, and Back leaves logging", async ({
  page,
  seed,
  focusByKeyboard,
}) => {
  await page.clock.setFixedTime("2026-06-20T12:00:00");
  await seed(seedStart);
  const link = linkOn(page);
  const heading = headingOn(page);

  await page.goto("/");
  for (const { name, title } of views) {
    await focusByKeyboard(link(name));
    await page.keyboard.press("Enter");
    await expect(heading(title)).toBeVisible();
  }

  await page.goto("/log");
  await focusByKeyboard(page.getByRole("button", { name: "Back" }));
  await page.keyboard.press("Enter");
  await expect(heading("Your period started June 14")).toBeVisible();
});

test("a device in dark mode gets the light look, in Nunito", async ({
  page,
  seed,
  checkPage,
}) => {
  await seed();
  await page.emulateMedia({ colorScheme: "dark" });

  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Hi, I’m Bloom" }),
  ).toBeVisible();

  const look = await page.evaluate(async () => {
    await document.fonts.ready;
    const { backgroundColor, color, colorScheme, fontFamily } =
      getComputedStyle(document.documentElement);
    return {
      backgroundColor,
      color,
      colorScheme,
      firstFont: fontFamily.split(",")[0],
      loadedFonts: [...document.fonts]
        .filter(({ status }) => status === "loaded")
        .map(({ family }) => family),
    };
  });
  expect(look).toEqual({
    backgroundColor: "rgb(255, 247, 248)",
    color: "rgb(46, 26, 34)",
    colorScheme: "light",
    firstFont: "Nunito",
    loadedFonts: ["Nunito"],
  });
  await checkPage();
  await page.getByRole("link", { name: "Settings" }).tap();
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
});

test("the shell keeps clear of the installed app's insets and sits at the Safari spacing without them", async ({
  page,
  seed,
}) => {
  await seed();
  await page.goto("/");
  const spacing = async () => {
    const settings = await page
      .getByRole("link", { name: "Settings" })
      .boundingBox();
    const tabBar = await page.getByRole("navigation").boundingBox();
    if (!settings || !tabBar) throw new Error("The shell is not visible");
    return {
      aboveSettings: settings.y,
      belowTabBar: 874 - tabBar.y - tabBar.height,
    };
  };
  await expect(
    page.getByRole("heading", { name: "Hi, I’m Bloom" }),
  ).toBeVisible();

  expect(await spacing()).toEqual({ aboveSettings: 12, belowTabBar: 16 });

  await page.evaluate(() => {
    const { style } = document.documentElement;
    style.setProperty("--inset-top", "62px");
    style.setProperty("--inset-bottom", "34px");
  });
  expect(await spacing()).toEqual({ aboveSettings: 66, belowTabBar: 34 });
});

test("on a short window, focused controls and the end of Today stay clear of the tab bar", async ({
  page,
  seed,
  focusByKeyboard,
}) => {
  await page.setViewportSize({ width: 800, height: 360 });
  await page.clock.setFixedTime("2026-06-20T12:00:00");
  await seed(seedStart);
  await page.goto("/");
  const tabBar = page.getByRole("navigation");
  const mood = page.getByRole("button", { name: "Mood" });
  const spaceAboveTabBar = async (item: Locator) => {
    const box = await item.boundingBox();
    const bar = await tabBar.boundingBox();
    if (!box || !bar) throw new Error("The item or the tab bar is not visible");
    return bar.y - box.y - box.height;
  };

  for (const name of ["Add last day", "Record a new period", "Flow", "Mood"]) {
    const control = page.getByRole("button", { name });
    await focusByKeyboard(control);
    expect(await spaceAboveTabBar(control), name).toBeGreaterThanOrEqual(0);
  }

  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  expect(await spaceAboveTabBar(mood)).toBeLessThan(0);
  await page.evaluate(() => {
    window.scrollTo(0, document.documentElement.scrollHeight);
  });
  expect(await spaceAboveTabBar(mood)).toBeGreaterThanOrEqual(0);
});

test("on a desktop window, the page and its sheet share one centered column", async ({
  page,
  seed,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await seed();
  await page.goto("/");
  await page.getByRole("button", { name: "Record period" }).tap();
  const sheet = page.getByRole("dialog");
  await expect(sheet).toBeVisible();

  const column = { x: 384, width: 672 };
  expect(await page.locator("#root > div").boundingBox()).toMatchObject(column);
  expect(await sheet.boundingBox()).toMatchObject(column);
});

test("on a desktop window, Sign in stays in the centered column", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Welcome to Bloom" }),
  ).toBeVisible();

  expect(await page.getByRole("main").boundingBox()).toMatchObject({
    x: 384,
    width: 672,
  });
});

test("the current tab differs from the same tab when not current in grayscale", async ({
  page,
  seed,
  expectDistinctInGrayscale,
}) => {
  await seed();
  await page.goto("/calendar");
  const tab = page.getByRole("link", { name: "Calendar" });
  await expect(tab).toBeVisible();
  await tab.evaluate((current) => {
    const other = current.cloneNode(true) as Element;
    other.removeAttribute("aria-current");
    document.querySelector('a[href="/insights"]')?.replaceWith(other);
  });

  await expectDistinctInGrayscale({
    current: tab.and(page.locator("[aria-current=page]")),
    other: tab.and(page.locator(":not([aria-current])")),
  });
});

test("without an offline-access marker, Bloom asks to sign in and creates no account database", async ({
  page,
  storage,
}) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", { name: "Welcome to Bloom" }),
  ).toBeVisible();
  expect(await storage()).toEqual({
    "bloom-control": { access: [], pendingSignOut: [], signInAttempt: [] },
  });
});

test("Bloom asks for the session status at start and again on reconnect", async ({
  page,
  context,
}) => {
  const isStatus = (request: Request) =>
    new URL(request.url()).pathname === "/api/session/status";
  const atStart = page.waitForRequest(isStatus);
  await page.goto("/");
  await atStart;
  await expect(
    page.getByRole("heading", { name: "Welcome to Bloom" }),
  ).toBeVisible();

  await context.setOffline(true);
  const onReconnect = page.waitForRequest(isStatus);
  await context.setOffline(false);
  await onReconnect;
});

test("Today labels fit their tiles at 360 px with 150% text", async ({
  page,
  seed,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.clock.setFixedTime("2026-06-20T12:00:00");
  await seed(seedStart);
  await page.goto("/");
  await page.evaluate(() => {
    document.documentElement.style.setProperty("font-size", "150%");
  });
  const symptoms = page.getByRole("button", { name: "Symptoms", exact: true });
  await expect(symptoms).toBeVisible();
  const fits = await symptoms.evaluate((tile) => {
    const label = tile.querySelector("span:last-child");
    if (!label) throw new Error("Missing Symptoms label");
    const text = label.getBoundingClientRect();
    const bounds = tile.getBoundingClientRect();
    return { left: text.left - bounds.left, right: bounds.right - text.right };
  });
  expect(fits.left).toBeGreaterThanOrEqual(0);
  expect(fits.right).toBeGreaterThanOrEqual(0);
});
