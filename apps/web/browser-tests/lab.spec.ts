import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { watchJourney } from "./journey-checks.ts";

const labPath = "/local-lab/";
const labBuild = join(
  import.meta.dirname,
  "../node_modules/.tmp/browser-tests/lab",
);

async function openLab(page: Page, params: Record<string, string>) {
  const outside: string[] = [];
  await page.context().route("**", (route) => {
    const { pathname } = new URL(route.request().url());
    if (!pathname.startsWith(labPath)) {
      outside.push(route.request().url());
      return route.abort();
    }
    const file = pathname.slice(labPath.length) || "index.html";
    return route.fulfill({ path: join(labBuild, file) });
  });
  await page.goto(`${labPath}?${new URLSearchParams(params).toString()}`);
  return outside;
}

test("the production Today and Calendar render from synthetic data, using only the lab's own files", async ({
  page,
}) => {
  const outside = await openLab(page, { ticket: "428" });
  const today = page.frameLocator('iframe[title="428·A-Today-recorded"]');
  const calendar = page.frameLocator('iframe[title="428·A-Calendar-logged"]');

  await expect(today.getByText("Tuesday, December 22")).toBeVisible();
  await expect(
    today.getByRole("heading", { name: "December 1 to 5" }),
  ).toBeVisible();
  await expect(
    calendar.getByRole("heading", { name: "December 2026" }),
  ).toBeVisible();
  await expect(
    calendar.getByRole("button", { name: /December 18.*spotting, logged/ }),
  ).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(outside).toEqual([]);
});

test("the overview shows each direction beside the others and a frame opens alone", async ({
  page,
}) => {
  await openLab(page, { ticket: "1" });
  const boxes = [];
  for (const letter of ["A", "B", "C"]) {
    const direction = page.getByRole("region", {
      name: `Direction ${letter} “Name ${letter}”`,
    });
    await expect(direction).toContainText(`Pitch ${letter}`);
    await expect(direction).toContainText(`Trade-offs: cost ${letter}`);
    const box = await direction.locator("iframe").boundingBox();
    boxes.push(box);
    expect(box).toMatchObject({ width: 402, height: 874, y: boxes[0]?.y });
  }
  const [first = 0, ...others] = boxes.map((box) => box?.x ?? 0);
  expect(others).toEqual([first + 442, first + 884]);

  await page.getByRole("link", { name: "1·B-Draft-empty" }).click();
  await expect(page.getByRole("heading", { name: "Draft B" })).toBeVisible();
  await expect(page.locator("iframe")).toHaveCount(0);
});

const presets = [
  { size: "402x874", safeArea: "installed", viewport: [402, 874], bottom: 34 },
  { size: "360x800", safeArea: "none", viewport: [360, 800], bottom: 0 },
  { size: "402x874", safeArea: "safari", viewport: [402, 724], bottom: 0 },
  { size: "800x360", safeArea: "installed", viewport: [800, 360], bottom: 21 },
];

for (const { size, safeArea, viewport, bottom } of presets) {
  test(`the ${size} ${safeArea} preset sets the frame's viewport and safe areas`, async ({
    page,
  }) => {
    await openLab(page, {
      frame: "428·A-Calendar-logged",
      size,
      "safe-area": safeArea,
    });
    const frame = page.frameLocator("iframe");
    await expect(
      frame.getByRole("heading", { name: "December 2026" }),
    ).toBeVisible();
    const seen = await frame.locator("html").evaluate((html) => ({
      viewport: [window.innerWidth, window.innerHeight],
      bottom: parseFloat(
        getComputedStyle(html).getPropertyValue("--inset-bottom"),
      ),
    }));
    expect(seen).toEqual({ viewport, bottom });
  });
}

for (const [size, gap] of [
  ["402x874", "14px"],
  ["800x360", "12px"],
] as const) {
  test(`the period editor in a ${size} frame has a ${gap} gap, ${gap === "12px" ? "the app's short layout" : "its usual layout"}`, async ({
    page,
  }) => {
    await openLab(page, { frame: "428·A-Calendar-logged", size });
    const frame = page.frameLocator("iframe");
    const day = frame.getByRole("button", { name: /December 3,/ });
    await day.click();
    await day.click();
    await frame.getByRole("button", { name: "Edit" }).click();
    const editor = frame.getByRole("dialog", { name: "Edit period" });
    await expect(editor.locator("> div")).toHaveCSS("row-gap", gap);
  });
}

async function expectNavigationFits(page: Page) {
  for (const link of await page.locator('nav a, a[href="./"]').all()) {
    const box = await link.boundingBox();
    expect(box).not.toBeNull();
    if (box === null) throw new Error("Navigation link has no layout box");
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(360);
  }
}

test("the lab index opens tickets and returns to choose another at phone width", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await openLab(page, {});
  await expect(
    page.getByRole("heading", { name: "Design lab", exact: true }),
  ).toBeVisible();
  const expected = await page.evaluate(() =>
    Object.entries(window.labTicketTitles).map(([id, title]) => ({
      name: `#${id} ${title}`,
      href: `?ticket=${id}`,
    })),
  );
  const links = page
    .getByRole("navigation", { name: "Design tickets" })
    .getByRole("link");
  expect(
    await links.evaluateAll((items) =>
      items.map((item) => ({
        name: item.textContent,
        href: item.getAttribute("href"),
      })),
    ),
  ).toEqual(expected);
  await expectNavigationFits(page);
  await page
    .getByRole("link", { name: "#1 Synthetic ticket", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "#1 Synthetic ticket", exact: true }),
  ).toBeVisible();
  await expectNavigationFits(page);
  await page.getByRole("link", { name: "All tickets" }).click();
  await page
    .getByRole("link", { name: "#2 Synthetic frames", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "#2 Synthetic frames", exact: true }),
  ).toBeVisible();
});

test("unknown lab tickets and frames recover to the index at phone width", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await openLab(page, { ticket: "unknown" });
  for (const query of ["ticket=unknown", "frame=unknown"]) {
    await page.goto(`${labPath}?${query}`);
    await expect(
      page.getByRole("heading", { name: "Page not found" }),
    ).toBeVisible();
    await expect(
      page.getByText("This ticket or frame isn’t in the design lab."),
    ).toBeVisible();
    await expectNavigationFits(page);
    await page.getByRole("link", { name: "All tickets" }).click();
    await expect(
      page.getByRole("heading", { name: "Design lab", exact: true }),
    ).toBeVisible();
  }
});

test("Today without an estimate has no accessibility problems", async ({
  page,
  context,
  baseURL,
}, testInfo) => {
  const { checkPage } = await watchJourney(context, baseURL);
  await page.setViewportSize({ width: 402, height: 874 });
  await openLab(page, { frame: "3·A-Today-unavailable" });
  await expect(
    page.getByText("Your history after October 7 is marked incomplete."),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Review history in Calendar" }),
  ).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath("today-unavailable.png"),
    animations: "disabled",
  });
  expect(await checkPage(page)).toEqual([]);
});

test("the countdown fits a 360 px phone on one line, and it and its explanation have no accessibility problems", async ({
  page,
  context,
  baseURL,
}) => {
  const { checkPage } = await watchJourney(context, baseURL);
  await page.setViewportSize({ width: 360, height: 800 });
  await openLab(page, { frame: "710·A-Today-1-countdown" });
  const headline = page.getByRole("heading", { name: "Period in 5 days" });
  await expect(headline).toHaveCSS("font-size", "32px");
  await expect(
    page.getByRole("heading", { name: "More estimates" }),
  ).toBeVisible();
  const lines = await headline.evaluate((element) => {
    const text = document.createRange();
    text.selectNodeContents(element);
    return text.getClientRects().length;
  });
  expect(lines).toBe(1);
  expect(await checkPage(page)).toEqual([]);

  await page.getByRole("button", { name: "How this is estimated" }).click();
  await expect(
    page.getByRole("dialog", { name: "How this is estimated" }),
  ).toBeVisible();
  expect(await checkPage(page)).toEqual([]);
});

test("the expected day and its named explanation button have no accessibility problems", async ({
  page,
  context,
  baseURL,
}) => {
  const { checkPage } = await watchJourney(context, baseURL);
  await page.setViewportSize({ width: 402, height: 874 });
  await openLab(page, { frame: "710·A-Today-3-expected-today" });
  await expect(
    page.getByRole("heading", { name: "Period expected today" }),
  ).toBeVisible();
  await expect(page.getByText("How this is estimated")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "More estimates" }),
  ).toBeVisible();
  expect(await checkPage(page)).toEqual([]);
});

test("a very late period and its link to Calendar have no accessibility problems", async ({
  page,
  context,
  baseURL,
}) => {
  const { checkPage } = await watchJourney(context, baseURL);
  await page.setViewportSize({ width: 402, height: 874 });
  await openLab(page, { frame: "710·A-Today-6-very-late" });
  await expect(
    page.getByRole("link", { name: "Forgot to log one? Add it in Calendar" }),
  ).toBeVisible();
  expect(await checkPage(page)).toEqual([]);
});

test("a late period, its failed Not yet and its answered check-in have no accessibility problems", async ({
  page,
  context,
  baseURL,
}) => {
  const { checkPage } = await watchJourney(context, baseURL);
  await page.setViewportSize({ width: 402, height: 874 });
  await openLab(page, { frame: "710·A-Today-4-late" });
  const question = page.getByRole("heading", {
    name: "Has your period started?",
  });
  await expect(question).toBeVisible();
  expect(await checkPage(page)).toEqual([]);

  await page.getByRole("button", { name: "Not yet" }).click();
  await expect(page.getByRole("alert")).toBeInViewport({ ratio: 1 });
  await page.screenshot({
    path: test.info().outputPath("late-alert.png"),
    animations: "disabled",
  });
  expect(await checkPage(page)).toEqual([]);

  await openLab(page, { frame: "710·A-Today-5-not-yet" });
  await expect(
    page.getByRole("heading", { name: "Period 2 days late" }),
  ).toBeVisible();
  await expect(question).toBeHidden();
  expect(await checkPage(page)).toEqual([]);
});

test("More estimates and each of its sheets have no accessibility problems", async ({
  page,
  context,
  baseURL,
}) => {
  const { checkPage } = await watchJourney(context, baseURL);
  await page.setViewportSize({ width: 402, height: 874 });
  await openLab(page, { frame: "710·A-Today-2-far-away" });
  await expect(
    page.getByRole("heading", { name: "More estimates" }),
  ).toBeVisible();
  expect(await checkPage(page)).toEqual([]);

  for (const [stem, name] of [
    ["1-ovulation", "Ovulation"],
    ["2-fertile-window", "Fertile window"],
    ["3-follicular", "Cycle phase"],
    ["4-luteal", "Cycle phase"],
    ["5-not-set", "Ovulation"],
    ["7-reason", "Ovulation"],
    ["8-next-ovulation", "Ovulation"],
    ["9-next-fertile-window", "Fertile window"],
  ] as const) {
    await openLab(page, { frame: `710·A-More-${stem}` });
    await expect(page.getByRole("dialog", { name })).toBeVisible();
    expect(await checkPage(page)).toEqual([]);
  }
});

test("Today with no last day has no accessibility problems before and after the period is late", async ({
  page,
  context,
  baseURL,
}) => {
  const { checkPage } = await watchJourney(context, baseURL);
  await page.setViewportSize({ width: 402, height: 874 });
  for (const [frame, headline] of [
    ["710·A-Today-7-no-last-day", "Period in 5 days"],
    ["710·A-Today-8-no-last-day-late", "Period 2 days late"],
  ] as const) {
    await openLab(page, { frame });
    await expect(page.getByRole("heading", { name: headline })).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Add last day" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "More estimates" }),
    ).toHaveCount(frame.endsWith("-late") ? 0 : 1);
    expect(await checkPage(page)).toEqual([]);
  }
});
