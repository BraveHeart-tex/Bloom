import { expect } from "@playwright/test";
import { test } from "./journey.ts";

test("a sign-in interrupted at Google reopens on Sign in, and a finished one reaches Today", async ({
  page,
  checkPage,
  focusByKeyboard,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  let google = "<title>Google</title><h1>Choose an account</h1>";
  await page.route("**/api/auth/start", (route) =>
    route.fulfill({ contentType: "text/html", body: google }),
  );
  const signIn = page.getByRole("button", { name: "Continue with Google" });
  const heading = (name: string) =>
    page.getByRole("heading", { level: 1, name, exact: true });

  await page.goto("/");
  await expect(heading("Welcome to Bloom")).toBeVisible();
  await checkPage();
  await signIn.tap();
  await expect(heading("Choose an account")).toBeVisible();

  const sessionChecked = page.waitForResponse("**/api/session/status");
  await page.goto("/");
  await expect(heading("Welcome to Bloom")).toBeVisible();
  await sessionChecked;

  google = '<meta http-equiv="refresh" content="0;url=/">';
  await page.route("**/api/session/status", (route) =>
    route.fulfill({
      json: {
        state: "signed-in",
        accountId: "account-test-1",
        email: "a@example.test",
      },
    }),
  );
  await focusByKeyboard(signIn);
  await page.keyboard.press("Enter");

  await expect(
    page.getByRole("dialog", { name: "When did your last period start?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close" }).tap();
  await expect(heading("Hi, I’m Bloom")).toBeVisible();
  await expect(page).toHaveURL("/");
});
