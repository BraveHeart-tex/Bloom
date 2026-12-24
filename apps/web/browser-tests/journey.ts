import { expect, test as base } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import type { AccountSession } from "../src/local";
import type { StoreDump } from "../src/local/test-support/account-stores";
import { openHarness } from "./harness-page.ts";
import { watchJourney } from "./journey-checks.ts";

type Seed = (
  account: AccountSession,
) => Promise<readonly { readonly kind: string }[]>;

interface JourneyFixtures {
  seed: (record?: Seed) => Promise<void>;
  storage: () => Promise<Readonly<Record<string, StoreDump>>>;
  focusByKeyboard: (target: Locator) => Promise<void>;
}

const tabToLinks = process.platform === "darwin" ? "Alt+Tab" : "Tab";

function readEveryDatabase(page: Page) {
  return page.evaluate(async () => {
    const settled = <T>(request: IDBRequest<T>) =>
      new Promise<T>((resolve, reject) => {
        request.onsuccess = () => {
          resolve(request.result);
        };
        request.onerror = () => {
          reject(request.error ?? new Error("IndexedDB request failed"));
        };
      });
    const readDatabase = async (name: string) => {
      const db = await settled(indexedDB.open(name));
      const stores = [...db.objectStoreNames];
      const transaction = db.transaction(stores);
      const records = await Promise.all(
        stores.map(async (store) => [
          store,
          await settled<unknown[]>(transaction.objectStore(store).getAll()),
        ]),
      );
      db.close();
      return [name, Object.fromEntries(records)] as const;
    };
    const databases = await indexedDB.databases();
    return Object.fromEntries(
      await Promise.all(databases.map(({ name = "" }) => readDatabase(name))),
    ) as Record<string, StoreDump>;
  });
}

export const test = base.extend<JourneyFixtures>({
  page: async ({ page, context, baseURL }, use, testInfo) => {
    const findProblems = await watchJourney(context, baseURL);
    await context.route("**/api/session/status", (route) =>
      route.fulfill({ json: { state: "signed-out" } }),
    );
    await use(page);
    const problems = await findProblems(page);
    if (problems.length || testInfo.status !== testInfo.expectedStatus) {
      const path = testInfo.outputPath("final-page.png");
      await page.screenshot({ path });
      await testInfo.attach("final page", { path });
    }
    expect(problems, "automatic journey checks").toEqual([]);
  },
  seed: async ({ context }, use) => {
    await use(async (record = () => Promise.resolve([])) => {
      const harness = await openHarness(context);
      const account = await harness.evaluateHandle(() =>
        window.localHarness.openMarkedTestAccount(),
      );
      const results = await account.evaluate(record);
      await account.evaluate((opened) => {
        opened.close();
      });
      await harness.close();
      expect(
        results.filter(({ kind }) => kind !== "committed"),
        "every seed command commits",
      ).toEqual([]);
    });
  },
  storage: async ({ page }, use) => {
    await use(() => readEveryDatabase(page));
  },
  focusByKeyboard: async ({ page }, use) => {
    await use(async (target) => {
      const isFocused = () =>
        target.evaluate((element) => element === document.activeElement);
      for (let presses = 0; presses < 50 && !(await isFocused()); presses += 1)
        await page.keyboard.press(tabToLinks);
      await expect(target, "Tab reaches the control").toBeFocused();
      expect(
        await target.evaluate((element) => {
          const { outlineStyle, outlineWidth } = getComputedStyle(element);
          const { x, y, width, height } = element.getBoundingClientRect();
          const top = document.elementFromPoint(x + width / 2, y + height / 2);
          return {
            outlined: outlineStyle !== "none" && parseFloat(outlineWidth) > 0,
            unobscured: element.contains(top),
          };
        }),
        "focus is visible",
      ).toEqual({ outlined: true, unobscured: true });
    });
  },
});
