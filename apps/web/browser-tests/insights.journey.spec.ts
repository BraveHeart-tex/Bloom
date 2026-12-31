import { expect } from "@playwright/test";
import { test } from "./journey.ts";

test("Insights, All periods and a symptom's dates pass the page checks, and the title steps down on a narrow phone", async ({
  page,
  seed,
  checkPage,
  focusByKeyboard,
  expectKeyboardInside,
}) => {
  await page.clock.setFixedTime("2026-12-22T12:00:00");
  await seed(async (account) => {
    const periods = [
      await account.recordPeriodStart({ start: "2026-06-14" }),
      await account.recordPeriodStart({
        start: "2026-07-11",
        end: "2026-07-15",
      }),
      await account.recordPeriodStart({
        start: "2026-08-10",
        end: "2026-08-13",
      }),
      await account.recordPeriodStart({
        start: "2026-09-05",
        end: "2026-09-10",
      }),
      await account.recordPeriodStart({
        start: "2026-10-07",
        end: "2026-10-11",
      }),
      await account.recordPeriodStart({
        start: "2026-11-09",
        end: "2026-11-13",
      }),
      await account.recordPeriodStart({
        start: "2026-12-08",
        end: "2026-12-12",
      }),
    ];
    const symptoms = [
      await account.setObservationField({
        date: "2025-11-18",
        field: "symptoms",
        value: { "cramps-pain": "mild" },
      }),
      await account.setObservationField({
        date: "2026-12-09",
        field: "symptoms",
        value: { "cramps-pain": "mild" },
      }),
    ];
    const [earlier, later] = periods.slice(3, 5);
    if (earlier?.kind !== "committed" || later?.kind !== "committed")
      return [...periods, ...symptoms];
    return [
      ...periods,
      ...symptoms,
      await account.markHistoryGap({
        anchor: {
          kind: "between",
          earlier: earlier.value.id,
          later: later.value.id,
        },
      }),
    ];
  });
  await page.goto("/insights");
  await expect(
    page.getByText("Average of 5 recorded cycles, from 26 to 33 days"),
  ).toBeVisible();
  const title = page.getByRole("heading", { level: 1, name: "Insights" });
  for (const [width, height, size] of [
    [360, 800, "26px"],
    [402, 874, "32px"],
  ] as const) {
    await page.setViewportSize({ width, height });
    await expect(title).toHaveCSS("font-size", size);
    await checkPage();
  }
  const seeAll = page.getByRole("button", { name: "See all" });
  await focusByKeyboard(seeAll);
  await page.keyboard.press("Enter");
  const sheet = page.getByRole("dialog", { name: "All periods" });
  await expect(sheet.getByText("Jun 14")).toBeVisible();
  await expectKeyboardInside(sheet);
  await checkPage();
  await sheet.getByRole("button", { name: "Done" }).tap();
  await expect(sheet).toBeHidden();
  await expect(seeAll).toBeFocused();

  const row = page.getByRole("button", { name: /^Cramps or pain/ });
  await focusByKeyboard(row);
  await page.keyboard.press("Enter");
  const dates = page.getByRole("dialog", { name: "Cramps or pain" });
  await expect(dates.getByText("December")).toBeVisible();
  await expectKeyboardInside(dates);
  await checkPage();
  await dates.getByRole("button", { name: "Done" }).tap();
  await expect(dates).toBeHidden();
  await expect(row).toBeFocused();
});
