import { expect } from "@playwright/test";
import { test } from "./journey.ts";

test("Nunito is requested before the app runs, and its arrival moves nothing", async ({
  page,
  seed,
}) => {
  await page.clock.setFixedTime("2026-06-20T12:00:00");
  await seed(async (account) => [
    await account.recordPeriodStart({ start: "2026-06-14" }),
  ]);
  const script = Promise.withResolvers<undefined>();
  const font = Promise.withResolvers<undefined>();
  const fontRequests: string[] = [];
  await page.route("**/assets/*.js", async (route) => {
    await script.promise;
    await route.continue();
  });
  await page.route("**/*.woff2", async (route) => {
    fontRequests.push(route.request().url());
    await font.promise;
    await route.continue();
  });
  const layout = () =>
    page
      .locator("h1, p, a, button")
      .evaluateAll((elements) =>
        elements.map((element) => element.getBoundingClientRect().height),
      );

  const fontRequested = page.waitForRequest("**/*.woff2");
  await page.goto("/", { waitUntil: "commit" });
  await fontRequested;
  script.resolve(undefined);
  await expect(
    page.getByRole("heading", { name: "Your period started June 14" }),
  ).toBeVisible();
  const loaded = () =>
    page.evaluate(() =>
      [...document.fonts].some(
        ({ family, status }) => family === "Nunito" && status === "loaded",
      ),
    );
  expect(await loaded()).toBe(false);
  const before = await layout();

  font.resolve(undefined);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));

  expect(await loaded()).toBe(true);
  expect(await layout()).toEqual(before);
  expect(fontRequests).toHaveLength(1);
});
