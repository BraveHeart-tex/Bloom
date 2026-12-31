import { expect } from "@playwright/test";
import { test } from "./journey.ts";

for (const way of ["swiping it down", "tapping the dimmed area"])
  test(`the onboarding sheet keeps the keyboard inside, and ${way} closes it for good`, async ({
    page,
    seed,
    checkPage,
    expectKeyboardInside,
    swipeDown,
  }) => {
    await page.clock.setFixedTime("2026-12-31T12:00:00");
    await seed(undefined, { isOnboardingOpen: true });
    await page.goto("/");
    const sheet = page.getByRole("dialog", {
      name: "When did your last period start?",
    });
    await expect(sheet).toBeVisible();
    await expectKeyboardInside(sheet);
    await checkPage();

    if (way === "swiping it down") await swipeDown(sheet);
    else await page.touchscreen.tap(200, 20);
    await expect(sheet).toBeHidden();
    const record = page.getByRole("button", { name: "Record period" });
    await expect(record).toBeFocused();

    await page.reload();
    await expect(record).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });
