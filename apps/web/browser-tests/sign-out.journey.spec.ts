import { expect } from "@playwright/test";
import { test } from "./journey.ts";

test("offline in Settings, Sign in again and Sign out explain why, and Cancel or a swipe returns focus", async ({
  page,
  context,
  seed,
  checkPage,
  focusByKeyboard,
  swipeDown,
}) => {
  await seed();
  await page.goto("/settings");
  const signInAgain = page.getByRole("button", { name: "Sign in again" });
  const signOut = page.getByRole("button", { name: "Sign out" });
  await expect(signInAgain).toBeVisible();
  await context.setOffline(true);

  await signInAgain.tap();
  await expect(page.getByRole("alert")).toBeVisible();
  await checkPage();

  await signOut.tap();
  await expect(page.getByRole("dialog", { name: "Sign out?" })).toBeVisible();
  await checkPage();
  await focusByKeyboard(page.getByRole("button", { name: "Cancel" }));
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(signOut).toBeFocused();

  await signOut.tap();
  await swipeDown(page.getByRole("dialog"));
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(signOut).toBeFocused();
});

test("signing out in one tab clears both, a reload stays signed out, and a second account sees only its own records", async ({
  page,
  context,
  seed,
  storage,
}) => {
  const answerStatus = (accountId: string) =>
    context.route("**/api/session/status", (route) =>
      route.fulfill({
        json: { state: "signed-in", accountId, email: "a@example.test" },
      }),
    );
  await context.route("**/api/session/sign-out", (route) =>
    route.fulfill({ json: { state: "signed-out" } }),
  );
  await context.route("**/api/auth/start", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<meta http-equiv="refresh" content="0;url=/">',
    }),
  );
  await seed(async (account) => [
    await account.recordPeriodStart({ start: "2026-06-14" }),
  ]);
  const heading = (name: string, tab = page) =>
    tab.getByRole("heading", { level: 1, name, exact: true });

  const otherTab = await context.newPage();
  await otherTab.clock.setFixedTime("2026-06-20T12:00:00");
  await otherTab.goto("/calendar");
  await expect(heading("June 2026", otherTab)).toBeVisible();
  await page.goto("/settings");
  await page.getByRole("button", { name: "Sign out" }).tap();
  await expect(heading("Welcome to Bloom")).toBeVisible();
  await expect(heading("Welcome to Bloom", otherTab)).toBeVisible();

  await answerStatus("account-test-1");
  const answered = page.waitForResponse("**/api/session/status");
  await page.goto("/");
  await answered;
  await expect(heading("Welcome to Bloom")).toBeVisible();

  await answerStatus("account-test-2");
  await page.getByRole("button", { name: "Continue with Google" }).tap();
  await expect(
    page.getByRole("dialog", { name: "When did your last period start?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close" }).tap();
  await expect(heading("Hi, I’m Bloom")).toBeVisible();

  const databases = Object.entries(await storage());
  const storeOf = (ending: string, store: string) =>
    databases.find(([name]) => name.endsWith(ending))?.[1][store];
  expect(storeOf("control", "access")).toMatchObject([
    { accountId: "account-test-1", state: "signed-out" },
    { accountId: "account-test-2", state: "granted" },
  ]);
  expect(storeOf("account-test-1", "periods")).toHaveLength(1);
  expect(storeOf("account-test-2", "periods")).toEqual([]);
});
