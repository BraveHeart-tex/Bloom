import { expect, test } from "@playwright/test";
import { openHarness } from "./harness-page.ts";
import { createAccountSeeder } from "./seed-account.ts";

test("empty seeds initialize once and remain pristine after another context mutates and signs out", async ({
  browser,
  baseURL,
}) => {
  let initializations = 0;
  const seed = createAccountSeeder(
    {
      newContext: async (options) => {
        initializations += 1;
        return browser.newContext(options);
      },
    },
    baseURL,
  );
  const options = baseURL ? { baseURL } : {};
  const first = await browser.newContext(options);
  const second = await browser.newContext(options);
  try {
    await seed(first);
    await seed(second);
    expect(initializations, "one empty-account initialization").toBe(1);

    const changed = await openHarness(first);
    expect(
      await changed.evaluate(async () => {
        const account = await window.localHarness.openAccount();
        const result = await account.recordPeriodStart({ start: "2026-06-14" });
        account.close();
        return result.kind;
      }),
    ).toBe("committed");
    expect(await changed.evaluate(() => window.localHarness.signOut())).toBe(
      "ended",
    );
    const third = await browser.newContext(options);
    try {
      await seed(third);
      for (const context of [second, third]) {
        const pristine = await openHarness(context);
        expect(
          await pristine.evaluate(() => window.localHarness.dumpStores()),
        ).toMatchObject({ periods: [] });
        await context.route("**/api/session/status", (route) =>
          route.fulfill({ json: { state: "signed-out" } }),
        );
        await pristine.goto("/");
        await expect(
          pristine.getByRole("heading", { name: "Hi, I’m Bloom" }),
        ).toBeVisible();
      }
    } finally {
      await third.close();
    }
  } finally {
    await first.close();
    await second.close();
  }
});

test("custom seeds commit real commands, reject refusals, and never initialize an empty snapshot", async ({
  browser,
  context,
  baseURL,
}) => {
  let initializations = 0;
  const seed = createAccountSeeder(
    {
      newContext: async (options) => {
        initializations += 1;
        return browser.newContext(options);
      },
    },
    baseURL,
  );
  await seed(context, async (account) => [
    await account.recordPeriodStart({ start: "2026-06-14" }),
  ]);
  const harness = await openHarness(context);
  expect(
    await harness.evaluate(() => window.localHarness.dumpStores()),
  ).toMatchObject({ periods: [{ start: "2026-06-14" }] });
  await expect(
    seed(context, async (account) => [
      await account.recordPeriodStart({ start: "not-a-date" }),
    ]),
  ).rejects.toThrow("every seed command commits");
  expect(initializations).toBe(0);
  expect(context.pages()).toEqual([harness]);
});
