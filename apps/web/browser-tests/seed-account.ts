import { expect } from "@playwright/test";
import type { Browser, BrowserContext } from "@playwright/test";
import type { Seed } from "./journey.ts";
import { openHarness } from "./harness-page.ts";

export function createAccountSeeder(
  browser: Pick<Browser, "newContext">,
  baseURL?: string,
) {
  let snapshot:
    Promise<Awaited<ReturnType<BrowserContext["storageState"]>>> | undefined;
  const initialize = async () => {
    const context = await browser.newContext(baseURL ? { baseURL } : {});
    try {
      const harness = await openHarness(context);
      await harness.evaluate(async () => {
        const account = await window.localHarness.openMarkedTestAccount();
        account.close();
      });
      await harness.close();
      return await context.storageState({ indexedDB: true });
    } finally {
      await context.close();
    }
  };
  return async (context: BrowserContext, record?: Seed) => {
    if (!record) {
      snapshot ??= initialize();
      await context.setStorageState(await snapshot);
      return;
    }
    const harness = await openHarness(context);
    try {
      const account = await harness.evaluateHandle(() =>
        window.localHarness.openMarkedTestAccount(),
      );
      const results = await account.evaluate(record);
      await account.evaluate((opened) => {
        opened.close();
      });
      expect(
        results.filter(({ kind }) => kind !== "committed"),
        "every seed command commits",
      ).toEqual([]);
    } finally {
      await harness.close();
    }
  };
}
