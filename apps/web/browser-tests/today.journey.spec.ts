import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { test } from "./journey.ts";

const headline = (page: Page, name: string) =>
  page.getByRole("heading", { level: 1, name, exact: true });
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

test("recording an earlier start, and then today's with a last day 4 days ahead, shows each, also after a reload", async ({
  page,
  seed,
  storage,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.setFixedTime("2026-12-19T12:00:00");
  await seed();
  await page.goto("/");
  await button(page, "Record period").tap();
  await button(page, "Friday, December 18").tap();
  await button(page, "Save period").tap();
  await expect(headline(page, "Your period started December 18")).toBeVisible();
  await page.reload();
  await expect(headline(page, "Your period started December 18")).toBeVisible();

  await page.clock.setFixedTime("2026-12-31T12:00:00");
  await button(page, "Record a new period").tap();
  await page.getByRole("button", { name: /^Last day/ }).tap();
  await button(page, "Next month").tap();
  await button(page, "Monday, January 4").tap();
  await button(page, "Save period").tap();
  const ahead = headline(page, "Your period December 31 to January 4");
  await expect(ahead).toBeVisible();
  await page.reload();

  await expect(ahead).toBeVisible();
  expect(await storage()).toMatchObject({
    "bloom-account-account-test-1": {
      periods: expect.arrayContaining([
        expect.objectContaining({ start: "2026-12-18" }),
        expect.objectContaining({ start: "2026-12-31", end: "2027-01-04" }),
      ]) as unknown,
    },
  });
});

test("a period recorded on Today appears in Calendar, also after a reload", async ({
  page,
  seed,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.setFixedTime("2026-12-22T12:00:00");
  await seed();
  await page.goto("/");
  await button(page, "Record period").tap();
  await button(page, "Friday, December 18").tap();
  await button(page, "Save period").tap();
  await expect(headline(page, "Your period started December 18")).toBeVisible();

  await page.getByRole("link", { name: "Calendar", exact: true }).tap();
  const recorded = page
    .getByRole("list", { name: "December 2026" })
    .getByText("Friday, December 18, period", { exact: true });
  await expect(recorded).toBeVisible();
  await page.reload();

  await expect(headline(page, "December 2026")).toBeVisible();
  await expect(recorded).toBeVisible();
});

test("the sheet keeps the keyboard inside, returns focus on close and announces the save", async ({
  page,
  seed,
  focusByKeyboard,
  checkPage,
  expectKeyboardInside,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.setFixedTime("2026-12-19T12:00:00");
  await seed();
  await page.goto("/");
  const sheet = page.getByRole("dialog", { name: "Record period" });
  const record = button(page, "Record period");
  await focusByKeyboard(record);
  await page.keyboard.press("Enter");
  await expect(sheet).toBeVisible();
  await expectKeyboardInside(sheet);
  await checkPage();
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(record).toBeFocused();

  await record.tap();
  await button(page, "Monday, December 21").tap();
  await button(page, "Save period").tap();
  await expect(page.getByRole("alert")).toContainText(
    "December 21 is in the future",
  );
  await checkPage();
  await expect(page.getByRole("status")).toHaveText("");

  await button(page, "Saturday, December 19, today").tap();
  await focusByKeyboard(button(page, "Save period"));
  await page.keyboard.press("Enter");
  await expect(sheet).toBeHidden();
  await expect(page.getByRole("status")).toHaveText("Saved");
  await expect(button(page, "Record a new period")).toBeFocused();
});

test("adding the last day shows the finished period, also after a reload", async ({
  page,
  seed,
  focusByKeyboard,
  checkPage,
}) => {
  await page.clock.setFixedTime("2026-12-23T12:00:00");
  await seed(async (account) => [
    await account.recordPeriodStart({ start: "2026-12-19" }),
  ]);
  await page.goto("/");
  const sheet = page.getByRole("dialog", { name: "When was the last day?" });
  const add = button(page, "Add last day");
  await add.tap();
  await expect(sheet).toBeVisible();
  await checkPage();
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(add).toBeFocused();

  await add.tap();
  await button(page, "Tuesday, December 22").tap();
  await focusByKeyboard(button(page, "Save last day"));
  await page.keyboard.press("Enter");
  await expect(sheet).toBeHidden();
  await expect(page.getByRole("status")).toHaveText("Saved");
  await expect(button(page, "Record period")).toBeFocused();

  for (const reload of [false, true]) {
    if (reload) await page.reload();
    await expect(
      headline(page, "Your last period December 19 to 22"),
    ).toBeVisible();
    await expect(page.getByText("4 days", { exact: true })).toBeVisible();
  }
});

test("the date sheet leaves the Safari spacing below Cancel, and the inset in the installed app", async ({
  page,
  seed,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await seed();
  await page.goto("/");
  await button(page, "Record period").tap();
  const cancel = button(page, "Cancel");
  await expect(cancel).toBeVisible();
  const belowCancel = async () => {
    const box = await cancel.boundingBox();
    if (!box) throw new Error("Cancel is not visible");
    return 874 - box.y - box.height;
  };

  expect(await belowCancel()).toBe(8);

  await page.evaluate(() => {
    document.documentElement.style.setProperty("--inset-bottom", "34px");
  });
  expect(await belowCancel()).toBe(34);
});

test("swiping a date sheet down discards the chosen day and returns focus to its button", async ({
  page,
  seed,
  storage,
  swipeDown,
}) => {
  await page.clock.setFixedTime("2026-12-23T12:00:00");
  await seed(async (account) => [
    await account.recordPeriodStart({ start: "2026-12-10" }),
  ]);
  await page.goto("/");
  const sheet = page.getByRole("dialog", { name: "When was the last day?" });
  const add = button(page, "Add last day");
  await expect(add).toBeVisible();
  const before = await storage();
  await add.tap();
  await button(page, "Monday, December 21").tap();
  await swipeDown(sheet);
  await expect(sheet).toBeHidden();
  await expect(add).toBeFocused();
  expect(await storage()).toEqual(before);

  await add.tap();
  await expect(button(page, "Wednesday, December 23, today")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("tapping the dimmed area discards the chosen day and returns focus to its button", async ({
  page,
  seed,
  storage,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.setFixedTime("2026-12-23T12:00:00");
  await seed(async (account) => [
    await account.recordPeriodStart({ start: "2026-12-10" }),
  ]);
  await page.goto("/");
  const sheet = page.getByRole("dialog", { name: "When was the last day?" });
  const add = button(page, "Add last day");
  await expect(add).toBeVisible();
  const before = await storage();
  await add.tap();
  await button(page, "Monday, December 21").tap();
  await page.touchscreen.tap(200, 20);
  await expect(sheet).toBeHidden();
  await expect(add).toBeFocused();
  expect(await storage()).toEqual(before);
});

test("a sheet slides, but opens and closes without a transition under reduced motion", async ({
  page,
  seed,
}) => {
  await seed();
  await page.goto("/");
  const sheet = page.getByRole("dialog");
  const transitions = () =>
    page.evaluate(() => {
      const started: string[] = [];
      document.addEventListener("transitionrun", ({ propertyName }) => {
        started.push(propertyName);
      });
      Object.assign(window, { started });
    });
  await transitions();
  const openAndClose = async () => {
    await button(page, "Record period").tap();
    await expect(sheet).toBeVisible();
    await button(page, "Cancel").tap();
    await expect(sheet).toBeHidden();
    return page.evaluate(() =>
      (window as unknown as { started: string[] }).started.splice(0),
    );
  };
  expect(await openAndClose()).toContain("transform");
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await openAndClose()).toEqual([]);
});

test("Today's tiles scroll to their field's card and focus its first choice", async ({
  page,
  seed,
  checkPage,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.setFixedTime("2026-12-23T12:00:00");
  await seed(async (account) => [
    await account.recordPeriodStart({ start: "2026-12-19" }),
  ]);
  await page.goto("/");
  for (const [field, choice] of [
    ["Flow", "None"],
    ["Symptoms", "Cramps or pain"],
    ["Mood", "Happy"],
  ] as const) {
    const tile = button(page, field);
    await tile.tap();
    const sheet = page.getByRole("dialog", {
      name: "Wednesday, Dec 23",
      exact: true,
    });
    const target = sheet.getByRole("button", { name: choice, exact: true });
    await expect(target).toBeFocused();
    const card = await sheet
      .getByRole("region", { name: field, exact: true })
      .boundingBox();
    const header = await button(page, "Done").boundingBox();
    if (!card || !header) throw new Error("The card or Done is not visible");
    expect(card.y).toBeGreaterThanOrEqual(header.y + header.height);
    expect(card.y + card.height).toBeLessThan(874);
    await checkPage();
    await button(page, "Done").tap();
    await expect(sheet).toBeHidden();
    await expect(tile).toBeFocused();
  }
});

test("the date of a recorded period steps down on a narrow phone", async ({
  page,
  seed,
}) => {
  await page.clock.setFixedTime("2026-12-22T12:00:00");
  await seed(async (account) => [
    await account.recordPeriodStart({ start: "2026-12-01", end: "2026-12-05" }),
  ]);
  await page.goto("/");
  const date = page
    .getByRole("heading", { name: /^Your last period/ })
    .getByText(/^Dec/);
  for (const [width, size] of [
    [360, "32px"],
    [402, "36px"],
  ] as const) {
    await page.setViewportSize({ width, height: 800 });
    await expect(date).toHaveCSS("font-size", size);
  }
});
