import { expect } from "@playwright/test";
import { test } from "./journey.ts";

test("each tab keeps its scroll position, and tapping the open tab scrolls it to the top", async ({
  page,
  seed,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 402, height: 420 });
  await page.clock.setFixedTime("2026-06-20T12:00:00");
  await seed(async (account) => [
    await account.recordPeriodStart({ start: "2026-06-14" }),
  ]);
  const open = async (name: string, title: string) => {
    const box = await page
      .getByRole("link", { name, exact: true })
      .boundingBox();
    if (!box) throw new Error(`${name} is not visible`);
    // CONSTRAINT: locator.tap() first scrolls the page to reveal the sticky tab bar.
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await expect(
      page.getByRole("heading", { level: 1, name: title }),
    ).toBeVisible();
    await expect(page.locator("main")).toHaveCount(1);
  };
  const scrollTop = () => page.evaluate(() => window.scrollY);
  const scrollTo = (top: number) =>
    page.evaluate(
      (y) =>
        new Promise<number>((resolve) => {
          document.addEventListener(
            "scroll",
            () => {
              resolve(window.scrollY);
            },
            { once: true },
          );
          window.scrollTo(0, y);
        }),
      top,
    );
  const today = "Your period started June 14";

  await page.goto("/");
  await expect(page.getByRole("heading", { name: today })).toBeVisible();
  expect(await scrollTo(30)).toBe(30);
  await open("Calendar", "June 2026");
  expect(await scrollTop()).toBe(0);
  expect(await scrollTo(90)).toBe(90);

  await open("Today", today);
  expect(await scrollTop()).toBe(30);
  await open("Settings", "Settings");
  expect(await scrollTop()).toBe(0);
  await open("Today", today);
  expect(await scrollTop()).toBe(30);
  await page.goBack();
  await expect(page.getByRole("heading", { name: "June 2026" })).toBeVisible();
  expect(await scrollTop()).toBe(90);

  const entries = await page.evaluate(() => history.length);
  await open("Calendar", "June 2026");
  expect(await scrollTop()).toBe(0);
  expect(await page.evaluate(() => history.length)).toBe(entries);
});
