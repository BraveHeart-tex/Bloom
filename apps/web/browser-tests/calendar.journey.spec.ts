import { expect } from "@playwright/test";
import { test } from "./journey.ts";

test("a period added from its day in Calendar keeps the keyboard inside and stays after a reload", async ({
  page,
  seed,
  focusByKeyboard,
  checkPage,
}) => {
  await page.clock.setFixedTime("2026-12-22T12:00:00");
  await seed();
  await page.goto("/calendar");
  const calendar = page.getByRole("list", { name: "November 2026" });
  const opened = calendar.getByRole("button", {
    name: /^Friday, November 6(, period)?$/,
  });
  const detail = page.getByRole("dialog", { name: "Friday, Nov 6" });
  const sheet = page.getByRole("dialog", { name: "Record period" });
  const record = detail.getByRole("button", { name: "Record period" });

  await page.getByRole("button", { name: "Previous month" }).tap();
  await focusByKeyboard(opened);
  await page.keyboard.press("Enter");
  await expect(detail).toBeVisible();
  await opened.evaluate((behind) => {
    behind.focus();
  });
  await expect(opened, "Calendar behind is inert").not.toBeFocused();
  await checkPage();
  await page.keyboard.press("Escape");
  await expect(detail).toBeHidden();
  await expect(opened).toBeFocused();

  await opened.tap();
  await focusByKeyboard(record);
  await page.keyboard.press("Enter");
  await expect(sheet).toBeVisible();
  await record.evaluate((behind) => {
    behind.focus();
  });
  await expect(record, "day detail behind is inert").not.toBeFocused();
  await checkPage();
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(detail).toBeVisible();
  await expect(record).toBeFocused();

  await record.tap();
  await sheet.getByRole("button", { name: "Tuesday, November 10" }).tap();
  await sheet.getByRole("button", { name: "Save period" }).tap();
  await expect(sheet).toBeHidden();
  await expect(detail.getByText("Nov 6 to 10", { exact: true })).toBeVisible();
  await expect(detail.getByRole("status")).toHaveText("Saved");
  const done = detail.getByRole("button", { name: "Done" });
  await expect(done).toBeFocused();
  await done.tap();
  await expect(opened).toBeFocused();

  const recorded = calendar.getByRole("button", { name: /, period$/ });
  await expect(recorded).toHaveCount(5);
  await page.reload();
  await page.getByRole("button", { name: "Previous month" }).tap();
  await expect(recorded).toHaveCount(5);
});
