import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { test } from "./journey.ts";

const tab = (page: Page, name: string) =>
  page.getByRole("link", { name, exact: true });

async function leftOf(page: Page, name: string) {
  const box = await tab(page, name).boundingBox();
  if (!box) throw new Error(`${name} is not visible`);
  return box.x;
}

function holdNextSlide(page: Page) {
  return page.evaluateHandle(() => {
    const pill = "::view-transition-group(tab-pill)";
    const slide = new Promise<{ from: number; to: number }>((resolve) => {
      const hold = (event: AnimationEvent) => {
        if (event.pseudoElement !== pill) return;
        document.removeEventListener("animationstart", hold);
        const animation = document
          .getAnimations()
          .find(
            ({ effect }) =>
              effect instanceof KeyframeEffect && effect.pseudoElement === pill,
          );
        if (!animation) throw new Error("The pill has no animation");
        animation.pause();
        const leftAt = (time: number) => {
          animation.currentTime = time;
          const { transform } = getComputedStyle(
            document.documentElement,
            pill,
          );
          return new DOMMatrix(transform).e;
        };
        const to = leftAt(249.999);
        const from = leftAt(0);
        animation.currentTime = 100;
        resolve({ from, to });
      };
      document.addEventListener("animationstart", hold);
    });
    return { slide };
  });
}

test("the pill slides to the chosen tab, and a third tab opens during the slide", async ({
  page,
  seed,
  focusByKeyboard,
}) => {
  await seed();
  await page.goto("/");
  const today = await leftOf(page, "Today");
  const calendar = await leftOf(page, "Calendar");
  const insights = await leftOf(page, "Insights");

  await focusByKeyboard(tab(page, "Calendar"));
  const first = await holdNextSlide(page);
  await page.keyboard.press("Enter");
  const toCalendar = await first.evaluate(({ slide }) => slide);
  expect(toCalendar.from).toBeCloseTo(today, 0);
  expect(toCalendar.to).toBeCloseTo(calendar, 0);
  await expect(tab(page, "Calendar")).toBeFocused();

  const second = await holdNextSlide(page);
  await tab(page, "Insights").tap();
  const toInsights = await second.evaluate(({ slide }) => slide);
  expect(toInsights.from).toBeCloseTo(calendar, 0);
  expect(toInsights.to).toBeCloseTo(insights, 0);
  await expect(page).toHaveURL("/insights");
  await expect(
    page.getByRole("heading", { level: 1, name: "Insights" }),
  ).toBeVisible();
});

test("the pill slides back to Today under the labels", async ({
  page,
  seed,
}) => {
  await seed();
  await page.goto("/insights");
  const today = await leftOf(page, "Today");

  const held = await holdNextSlide(page);
  await tab(page, "Today").tap();
  const toToday = await held.evaluate(({ slide }) => slide);
  expect(toToday.to).toBeCloseTo(today, 0);

  const layers = await page.evaluate(() =>
    ["tab-pill", "tab-today", "tab-calendar", "tab-insights"].map((name) => {
      const group = `::view-transition-group(${name})`;
      return getComputedStyle(document.documentElement, group).zIndex;
    }),
  );
  expect(layers).toEqual(["-1", "auto", "auto", "auto"]);
});

for (const { choices, path, added } of [
  { choices: ["/calendar", "/insights"], path: "/insights", added: 2 },
  { choices: ["/calendar", "/"], path: "/", added: 2 },
  { choices: ["/calendar", "/calendar"], path: "/calendar", added: 1 },
])
  test(`choosing ${choices.join(" then ")} before a slide can start ends on ${path}`, async ({
    page,
    seed,
  }) => {
    await seed();
    await page.goto("/");
    await expect(tab(page, "Today")).toHaveAttribute("aria-current", "page");

    const result = await page.evaluate(async (paths) => {
      const before = history.length;
      for (const choice of paths)
        document.querySelector<HTMLElement>(`nav a[href="${choice}"]`)?.click();
      const lastInQueue = document.startViewTransition();
      await lastInQueue.updateCallbackDone;
      return {
        path: location.pathname,
        current: document
          .querySelector("nav [aria-current=page]")
          ?.getAttribute("href"),
        added: history.length - before,
      };
    }, choices);

    expect(result).toEqual({ path, current: path, added });
  });

for (const { name, setUp } of [
  {
    name: "with reduced motion",
    setUp: (page: Page) => page.emulateMedia({ reducedMotion: "reduce" }),
  },
  {
    name: "without the View Transition API",
    setUp: (page: Page) =>
      page.addInitScript(() => {
        Reflect.deleteProperty(Document.prototype, "startViewTransition");
      }),
  },
])
  test(`${name}, the tab changes at once with no slide`, async ({
    page,
    seed,
  }) => {
    await seed();
    await setUp(page);
    await page.goto("/");
    await expect(tab(page, "Today")).toHaveAttribute("aria-current", "page");

    const atOnce = await tab(page, "Calendar").evaluate((link) => {
      let slides = 0;
      const { startViewTransition } = document as Partial<Document>;
      if (startViewTransition)
        document.startViewTransition = (...options) => {
          slides += 1;
          return startViewTransition.apply(document, options);
        };
      (link as HTMLElement).click();
      return new Promise((resolve) => {
        requestAnimationFrame(() => {
          resolve({ current: link.getAttribute("aria-current"), slides });
        });
      });
    });

    expect(atOnce).toEqual({ current: "page", slides: 0 });
  });
