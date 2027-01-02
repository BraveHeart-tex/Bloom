import { expect, test as base } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import type { AccountSession } from "../src/local";
import type { StoreDump } from "../src/local/test-support/account-stores";
import { findLookalikes } from "./grayscale.ts";
import { type JourneyChecks, watchJourney } from "./journey-checks.ts";
import { createAccountSeeder } from "./seed-account.ts";

export type Seed = (
  account: AccountSession,
) => Promise<readonly { readonly kind: string }[]>;

interface JourneyFixtures {
  seed: (
    record?: Seed,
    options?: { readonly isOnboardingOpen?: boolean },
  ) => Promise<void>;
  storage: () => Promise<Readonly<Record<string, StoreDump>>>;
  focusByKeyboard: (target: Locator) => Promise<void>;
  checkPage: () => Promise<void>;
  swipeDown: (sheet: Locator) => Promise<void>;
  expectKeyboardInside: (sheet: Locator) => Promise<void>;
  expectDistinctInGrayscale: (
    states: Readonly<Record<string, Locator>>,
  ) => Promise<void>;
  journeyChecks: JourneyChecks;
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

function settleMotion(page: Page) {
  return page.evaluate(async () => {
    const inlineStyles = () =>
      Array.from(document.querySelectorAll("[style]"), (element) =>
        element.getAttribute("style"),
      ).join();
    let before = inlineStyles();
    for (let still = 0, frame = 0; still < 3 && frame < 240; frame += 1) {
      await new Promise((resolve) => {
        requestAnimationFrame(resolve);
      });
      const now = inlineStyles();
      still = now === before ? still + 1 : 0;
      before = now;
    }
    await Promise.allSettled(
      document
        .getAnimations()
        .filter(
          ({ effect, playState }) =>
            playState !== "paused" &&
            effect?.getComputedTiming().endTime !== Infinity,
        )
        .map(({ finished }) => finished),
    );
  });
}

async function swipeFromGrabber(sheet: Element) {
  const { x, y, width, height } = sheet.getBoundingClientRect();
  const clientX = x + width / 2;
  const target = document.elementFromPoint(clientX, y + 12) ?? sheet;
  const nextFrame = () =>
    new Promise((resolve) => {
      requestAnimationFrame(resolve);
    });
  const send = async (type: string, clientY: number) => {
    const touch = { identifier: 1, target, clientX, clientY };
    const touches = type === "touchend" ? [] : [touch];
    target.dispatchEvent(
      Object.assign(new Event(type, { bubbles: true, cancelable: true }), {
        touches,
        targetTouches: touches,
        changedTouches: [touch],
      }),
    );
    await nextFrame();
  };
  await send("touchstart", y + 12);
  for (const part of [0.05, 0.2, 0.4, 0.6, 0.8])
    await send("touchmove", y + 12 + height * part);
  await send("touchend", y + 12 + height * 0.8);
}

export const test = base.extend<
  JourneyFixtures,
  { seedAccount: ReturnType<typeof createAccountSeeder> }
>({
  seedAccount: [
    async ({ browser }, use, workerInfo) => {
      await use(createAccountSeeder(browser, workerInfo.project.use.baseURL));
    },
    { scope: "worker" },
  ],
  journeyChecks: async ({ context, baseURL }, use) => {
    await use(await watchJourney(context, baseURL));
  },
  page: async ({ page, context, journeyChecks }, use, testInfo) => {
    await context.route("**/api/session/status", (route) =>
      route.fulfill({ json: { state: "signed-out" } }),
    );
    await use(page);
    await settleMotion(page);
    await journeyChecks.checkPage(page);
    const problems = [...journeyChecks.problems];
    if (problems.length || testInfo.status !== testInfo.expectedStatus) {
      const path = testInfo.outputPath("final-page.png");
      await page.screenshot({ path });
      await testInfo.attach("final page", { path });
    }
    expect(problems, "automatic journey checks").toEqual([]);
  },
  seed: async ({ context, seedAccount }, use) => {
    await use((record, options) => seedAccount(context, record, options));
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
      await settleMotion(page);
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
  checkPage: async ({ page, journeyChecks }, use, testInfo) => {
    let states = 0;
    await use(async () => {
      states += 1;
      await settleMotion(page);
      if (!(await journeyChecks.checkPage(page)).length) return;
      const path = testInfo.outputPath(`checked-page-${String(states)}.png`);
      await journeyChecks.screenshot(page, path);
      await testInfo.attach(`checked page ${String(states)}`, { path });
    });
  },
  expectKeyboardInside: async ({ page }, use) => {
    await use(async (sheet) => {
      const controls = sheet.locator('button:not([tabindex="-1"]):visible');
      await expect(sheet).toBeFocused();
      await page.keyboard.press(`Shift+${tabToLinks}`);
      await expect(controls.last(), "Tab wraps to the last").toBeFocused();
      await page.keyboard.press(tabToLinks);
      await expect(controls.first(), "Tab wraps to the first").toBeFocused();
    });
  },
  swipeDown: async ({ page }, use) => {
    await use(async (sheet) => {
      await expect(sheet).toBeVisible();
      await settleMotion(page);
      await sheet.evaluate(swipeFromGrabber);
      await expect(page.locator("[data-swiping]")).toHaveCount(0);
    });
  },
  expectDistinctInGrayscale: async ({ page, journeyChecks }, use) => {
    await use(async (states) => {
      // CONSTRAINT: a screenshot restarts a placeholder's endless animation, which then keeps fading the element after its content is read.
      await expect(page.locator(".history-placeholder")).toHaveCount(0);
      const screenshots: Parameters<typeof findLookalikes>[1][number][] = [];
      for (const [name, state] of Object.entries(states)) {
        await state.evaluate((element) => {
          element.scrollIntoView({ block: "center" });
        });
        const png = (await journeyChecks.screenshot(state)).toString("base64");
        const box = await state.boundingBox();
        if (!box) throw new Error(`${name} is not visible`);
        screenshots.push({ name, png, box });
      }
      expect(
        await findLookalikes(page, screenshots),
        "states look different in grayscale",
      ).toEqual([]);
    });
  },
});
