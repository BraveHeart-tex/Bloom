import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { test } from "./journey.ts";

interface Screen {
  readonly left: number;
  readonly top: number;
  readonly scale: number;
  readonly isInert: boolean;
}

interface Frame {
  readonly path: string;
  readonly today: Screen | undefined;
  readonly tabBar: Screen | undefined;
  readonly settings: Screen | undefined;
  readonly dim: number;
}

type Way = "settings button" | "back button" | "browser back";

const width = 402;
const todayTitle = "Your period started";
const settingsTitle = (page: Page) =>
  page.getByRole("heading", { name: "Settings" });
const settingsButton = (page: Page) =>
  page.getByRole("link", { name: "Settings" });
const backButton = (page: Page) =>
  page.getByRole("banner").getByRole("link", { name: "Today" });

async function openToday(page: Page) {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: todayTitle })).toBeVisible();
}

function move(
  page: Page,
  steps: readonly {
    readonly by: Way;
    readonly halfway?: boolean;
    readonly isSlide?: boolean;
  }[],
) {
  return page.evaluate(async (ways) => {
    const placeOf = (part: Element | null | undefined) => {
      if (!part?.checkVisibility()) return undefined;
      let left = 0;
      let scale = 1;
      for (
        let parent: Element | null = part;
        parent;
        parent = parent.parentElement
      ) {
        const matrix = new DOMMatrix(getComputedStyle(parent).transform);
        left += matrix.e;
        scale *= matrix.a;
      }
      const middle = document.documentElement.clientHeight / 2;
      return {
        left,
        scale,
        top: middle + (part.getBoundingClientRect().top - middle) / scale,
        isInert: part.closest("[inert]") !== null,
      };
    };
    const look = (): Frame => {
      const titles = [...document.querySelectorAll("h1")];
      const isSettings = (title: Element) => title.textContent === "Settings";
      const dim = document.querySelector("#root .fixed.bg-foreground");
      return {
        path: location.pathname,
        today: placeOf(titles.find((title) => !isSettings(title))),
        tabBar: placeOf(document.querySelector("nav")),
        settings: placeOf(titles.find(isSettings)),
        dim: dim?.checkVisibility() ? Number(getComputedStyle(dim).opacity) : 0,
      };
    };
    const nextFrame = () => new Promise(requestAnimationFrame);
    const slide = async () => {
      for (let wait = 0; wait < 60; wait += 1) {
        const moving = document.getAnimations();
        if (moving.length > 0) return moving;
        await nextFrame();
      }
      return [];
    };
    const during = async () => {
      const moving = (await slide()).map((animation) => ({
        animation,
        now: animation.currentTime,
      }));
      if (moving.length === 0) return [];
      const seen = [0, 40, 80, 120, 160].map((time) => {
        for (const { animation } of moving) animation.currentTime = time;
        return look();
      });
      for (const { animation, now } of moving) animation.currentTime = now;
      return seen;
    };
    const before = look();
    const frames: Frame[] = [];
    const starts: Frame[] = [];
    const turns: { from: Frame; to: Frame }[] = [];
    for (const { by, halfway = false, isSlide = false } of ways) {
      while (halfway) {
        const left = look().settings?.left ?? Number.NaN;
        if (left > 60 && left < 390) break;
        if (frames.length > 600) throw new Error("Settings never got halfway");
        await nextFrame();
        frames.push(look());
      }
      let from = look();
      const moved =
        by === "settings button"
          ? nextFrame()
          : new Promise<void>((resolve) => {
              window.addEventListener(
                "popstate",
                () => {
                  from = look();
                },
                { once: true, capture: true },
              );
              // CONSTRAINT: resolve after the router's listener, so the next frame is read after motion's.
              window.addEventListener(
                "popstate",
                () => {
                  resolve();
                },
                { once: true },
              );
            });
      if (by === "browser back") history.back();
      else
        document
          .querySelector<HTMLElement>(
            by === "back button"
              ? "header:not([inert] *) a[href='/']"
              : "a[aria-label=Settings]",
          )
          ?.click();
      await moved;
      await nextFrame();
      turns.push({ from, to: look() });
      frames.push(look());
      if (isSlide) {
        const seen = await during();
        frames.push(...seen);
        starts.push(...seen.slice(0, 1));
      }
    }
    let still = 0;
    while (still < 10) {
      await nextFrame();
      const now = look();
      still =
        JSON.stringify(now) === JSON.stringify(frames.at(-1)) ? still + 1 : 0;
      frames.push(now);
      if (frames.length > 600)
        throw new Error("The screens never came to rest");
    }
    return { before, frames, starts, turns, after: look() };
  }, steps);
}

const showingBoth = (frames: readonly Frame[]) =>
  frames.flatMap(({ today, tabBar, settings, dim }) =>
    today && tabBar && settings ? [{ today, tabBar, settings, dim }] : [],
  );

function expectSlide(frames: readonly Frame[]) {
  const both = showingBoth(frames);
  const halfway = both.filter(
    ({ settings }) => settings.left > 20 && settings.left < width - 20,
  );
  expect(halfway.length).toBeGreaterThan(2);
  for (const { today, tabBar, settings, dim } of halfway) {
    const covered = 1 - settings.left / width;
    expect(today.left / width).toBeCloseTo(-0.24 * covered, 1);
    expect(today.scale).toBeCloseTo(1 - 0.025 * covered, 2);
    expect(dim).toBeCloseTo(0.1 * covered, 1);
    // CONSTRAINT: the motion runs on between two readings of one frame.
    expect(Math.abs(tabBar.left - today.left)).toBeLessThan(5);
    expect(tabBar.scale).toBeCloseTo(today.scale, 2);
  }
}

const reportBack = (page: Page, report: boolean | undefined) =>
  page.evaluate((value) => {
    Object.defineProperty(PopStateEvent.prototype, "hasUAVisualTransition", {
      configurable: true,
      get: () => value,
    });
  }, report);

test.beforeEach(async ({ page, seed }) => {
  await page.setViewportSize({ width, height: 420 });
  // CONSTRAINT: page.clock also replaces performance.now, from which motion starts its animations.
  await seed(async (account) => [
    await account.recordPeriodStart({ start: account.today() }),
  ]);
});

test("Settings slides over Today and the tab bar, and going back reverses it", async ({
  page,
}) => {
  await openToday(page);
  const opening = await move(page, [{ by: "settings button", isSlide: true }]);
  expectSlide(opening.frames);
  expect(
    showingBoth(opening.frames).every(
      ({ today, settings }) => today.isInert && !settings.isInert,
    ),
  ).toBe(true);
  expect(opening.after).toMatchObject({
    path: "/settings",
    settings: { left: 0, scale: 1 },
  });
  expect(opening.after.today).toBeUndefined();
  expect(opening.after.tabBar).toBeUndefined();

  const closing = await move(page, [{ by: "back button", isSlide: true }]);
  expectSlide(closing.frames);
  expect(
    showingBoth(closing.frames).every(
      ({ today, settings }) => !today.isInert && settings.isInert,
    ),
  ).toBe(true);
  expect(closing.after).toEqual(opening.before);
});

test("neither screen jumps while both show, also when going back interrupts the opening", async ({
  page,
}) => {
  await openToday(page);
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        document.addEventListener("scroll", resolve, { once: true });
        window.scrollTo(0, 30);
      }),
  );
  const expectStill = (
    frames: readonly Frame[],
    today: Screen | undefined,
    settings: Screen | undefined,
  ) => {
    const both = showingBoth(frames);
    expect(both.length).toBeGreaterThan(0);
    for (const frame of both) {
      expect(frame.today.top).toBeCloseTo(today?.top ?? Number.NaN, 0);
      expect(frame.settings.top).toBeCloseTo(settings?.top ?? Number.NaN, 0);
    }
  };
  const opening = await move(page, [{ by: "settings button", isSlide: true }]);
  const { today } = opening.before;
  const { settings } = opening.after;
  expectStill(opening.frames, today, settings);
  const closing = await move(page, [{ by: "back button", isSlide: true }]);
  expectStill(closing.frames, today, settings);
  expect(await page.evaluate(() => window.scrollY)).toBe(30);

  const interrupted = await move(page, [
    { by: "settings button" },
    { by: "browser back", halfway: true, isSlide: true },
  ]);
  expectStill(interrupted.frames, today, settings);
  const [start] = interrupted.starts;
  const { from } = interrupted.turns[1] ?? {};
  expect(start?.settings?.left).toBeGreaterThan(0.5);
  expect(start?.settings?.left).toBeLessThan((from?.settings?.left ?? 0) + 1);
  expect(start?.today?.left).toBeGreaterThan(-0.24 * width);
  expect(start?.today?.left).toBeLessThan((from?.today?.left ?? 0) + 1);
  expect(interrupted.after).toEqual(opening.before);
  expect(await page.evaluate(() => window.scrollY)).toBe(30);
});

test("the back button goes back in history when Settings was opened from Today, also after a reload", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openToday(page);
  await settingsButton(page).tap();
  await expect(settingsTitle(page)).toBeVisible();
  expect(
    await page.evaluate(() => (history.state as { usr: unknown }).usr),
  ).toBe("opened from Today");
  await page.reload();
  const entries = await page.evaluate(() => history.length);
  await backButton(page).tap();
  await expect(page.getByRole("heading", { name: todayTitle })).toBeVisible();
  expect(await page.evaluate(() => history.length)).toBe(entries);
  await page.goForward();
  await expect(settingsTitle(page)).toBeVisible();
});

test("the back button replaces Settings with Today when Settings was opened directly", async ({
  page,
}) => {
  await page.goto("/settings");
  await expect(settingsTitle(page)).toBeVisible();
  const entries = await page.evaluate(() => history.length);
  await backButton(page).tap();
  await expect(page.getByRole("heading", { name: todayTitle })).toBeVisible();
  await expect(page).toHaveURL("/");
  expect(await page.evaluate(() => history.length)).toBe(entries);
});

test("a way back that the browser already animated is not animated again, and one with no report is", async ({
  page,
}) => {
  await openToday(page);
  await move(page, [{ by: "settings button" }]);
  await reportBack(page, true);
  const reported = await move(page, [{ by: "browser back" }]);
  expect(showingBoth(reported.frames)).toEqual([]);
  expect(reported.turns[0]?.to).toEqual(reported.after);

  const interrupted = await move(page, [
    { by: "settings button" },
    { by: "browser back", halfway: true },
  ]);
  expect(interrupted.turns[1]?.to).toEqual(interrupted.after);

  await move(page, [{ by: "settings button" }]);
  await reportBack(page, undefined);
  expectSlide(
    (await move(page, [{ by: "browser back", isSlide: true }])).frames,
  );
});

test("focus goes to the back button when Settings opens and to the Settings button when it closes, with a ring only after the keyboard", async ({
  page,
  focusByKeyboard,
}) => {
  const ring = page.locator(":focus-visible");
  await openToday(page);
  await settingsButton(page).tap();
  await expect(backButton(page)).toBeFocused();
  await expect(ring).toHaveCount(0);
  await backButton(page).tap();
  await expect(settingsButton(page)).toBeFocused();
  await expect(ring).toHaveCount(0);

  await page.reload();
  await focusByKeyboard(settingsButton(page));
  await page.keyboard.press("Enter");
  await expect(backButton(page)).toBeFocused();
  await expect(ring).toHaveCount(1);
  await page.keyboard.press("Enter");
  await expect(settingsButton(page)).toBeFocused();
  await expect(ring).toHaveCount(1);
});

test("with reduced motion Settings opens and closes at once", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openToday(page);
  for (const by of ["settings button", "back button"] as const) {
    const { frames, turns, after } = await move(page, [{ by }]);
    expect(showingBoth(frames)).toEqual([]);
    expect(turns[0]?.to).toEqual(after);
  }
});

test("going forward to Settings with a sheet open takes the sheet away at once", async ({
  page,
}) => {
  await openToday(page);
  await move(page, [{ by: "settings button" }]);
  await move(page, [{ by: "back button" }]);
  await page.getByRole("button", { name: "Add last day" }).tap();
  await expect(page.getByRole("dialog")).toBeVisible();
  const sheets = await page.evaluate(async () => {
    const gone = new Promise((resolve) => {
      window.addEventListener("popstate", resolve, { once: true });
    });
    history.forward();
    await gone;
    await new Promise(requestAnimationFrame);
    return document.querySelectorAll("[role=dialog]").length;
  });
  expect(sheets).toBe(0);
  await expect(backButton(page)).toBeFocused();
});
