import { expect } from "@playwright/test";
import type { Request } from "@playwright/test";
import { test } from "./journey.ts";

const views = ["Calendar", "Insights", "Settings", "Today"];

test("the shell opens every view by touch and by keyboard, and Calendar survives a reload", async ({
  page,
  seed,
  storage,
  focusByKeyboard,
}) => {
  await seed(async (account) => [
    await account.recordPeriodStart({ start: "2026-06-14" }),
  ]);
  const link = (name: string) => page.getByRole("link", { name, exact: true });
  const heading = (name: string) =>
    page.getByRole("heading", { level: 1, name, exact: true });

  await page.goto("/");
  await expect(heading("Today")).toBeVisible();
  for (const view of views) {
    await link(view).tap();
    await expect(heading(view)).toBeVisible();
  }
  for (const view of views) {
    await focusByKeyboard(link(view));
    await page.keyboard.press("Enter");
    await expect(heading(view)).toBeVisible();
  }

  await link("Log").tap();
  await focusByKeyboard(page.getByRole("button", { name: "Back" }));
  await page.keyboard.press("Enter");
  await expect(heading("Today")).toBeVisible();

  await link("Calendar").tap();
  await page.reload();

  await expect(heading("Calendar")).toBeVisible();
  await expect(page).toHaveURL("/calendar");
  expect(await storage()).toMatchObject({
    "bloom-account-account-test-1": { periods: [{ start: "2026-06-14" }] },
  });
});

test("without an offline-access marker, Bloom asks to sign in and creates no account database", async ({
  page,
  storage,
}) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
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
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();

  await context.setOffline(true);
  const onReconnect = page.waitForRequest(isStatus);
  await context.setOffline(false);
  await onReconnect;
});
