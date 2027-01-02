import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { test } from "./journey.ts";

interface Screen {
  readonly title: string;
  readonly isOutgoing: boolean;
  readonly isShown: boolean;
  readonly opacity: number;
  readonly rise: number;
  readonly top: number;
}

interface Frame {
  readonly path: string;
  readonly pill: number;
  readonly screens: readonly Screen[];
}

const tab = (page: Page, name: string) =>
  page.getByRole("link", { name, exact: true });

async function openToday(page: Page) {
  await page.goto("/");
  await expect(tab(page, "Today")).toHaveAttribute("aria-current", "page");
  await expect(
    page.getByRole("heading", { name: "Your period started" }),
  ).toBeVisible();
}

function choose(
  page: Page,
  choices: readonly {
    readonly path: string;
    readonly afterPill?: number;
  }[],
) {
  return page.evaluate(async (steps) => {
    const look = (): Frame => ({
      path: location.pathname,
      pill: (() => {
        const pill = document.querySelector("nav li[aria-hidden=true]");
        const row = pill?.parentElement;
        if (!pill || !row) throw new Error("There is no pill");
        return pill.getBoundingClientRect().x - row.getBoundingClientRect().x;
      })(),
      screens: [...document.querySelectorAll("main")].map((main) => {
        const heading = main.querySelector("h1");
        if (!heading) throw new Error("A screen has no title");
        let opacity = 1;
        let rise = 0;
        for (
          let part: Element | null = main;
          part && part !== document.body;
          part = part.parentElement
        ) {
          const style = getComputedStyle(part);
          opacity *= Number(style.opacity);
          rise += new DOMMatrix(style.transform).f;
        }
        return {
          title: heading.textContent,
          isOutgoing: main.closest("[inert]") !== null,
          isShown: main.checkVisibility(),
          opacity,
          rise,
          top: heading.getBoundingClientRect().top - rise,
        };
      }),
    });
    const nextFrame = () => new Promise(requestAnimationFrame);
    const { port1, port2 } = new MessageChannel();
    const nextTask = () =>
      new Promise((resolve) => {
        port1.onmessage = resolve;
        port2.postMessage(null);
      });
    const second = document.querySelector<HTMLElement>("nav li:nth-child(3)");
    if (!second) throw new Error("There is no second tab");
    const step = second.offsetLeft;
    const before = look();
    const frames: Frame[] = [];
    const slides: { from: Frame; start: Frame; during: Frame }[] = [];
    let from = before;
    // CONSTRAINT: without a start time an animation holds still. WebKit on Linux moves a running one between the seek and the read.
    const recordSlide = () => {
      const moving = document
        .getAnimations()
        .map((animation) => ({ animation, startTime: animation.startTime }));
      const lookAt = (time: number) => {
        for (const { animation } of moving) {
          animation.startTime = null;
          animation.currentTime = time;
        }
        return look();
      };
      const start = lookAt(0);
      slides.push({ from, start, during: lookAt(60) });
      for (const { animation, startTime } of moving)
        animation.startTime = startTime;
      frames.push(start);
    };
    // CONSTRAINT: on a slow runner a slide can end before the next frame, so it is read as soon as motion creates it.
    const BrowserAnimation = window.Animation;
    window.Animation = class extends BrowserAnimation {
      constructor(
        effect?: AnimationEffect | null,
        timeline?: AnimationTimeline | null,
      ) {
        super(effect, timeline);
        if (
          effect instanceof KeyframeEffect &&
          effect.target?.matches("nav li[aria-hidden=true]")
        )
          queueMicrotask(recordSlide);
      }
    };
    for (const [index, { path, afterPill }] of steps.entries()) {
      // CONSTRAINT: on a slow runner one frame can outlast the slide that this choice interrupts.
      if (afterPill !== undefined)
        while (look().pill <= afterPill) await nextTask();
      else if (index > 0) await nextFrame();
      from = look();
      document.querySelector<HTMLElement>(`nav a[href="${path}"]`)?.click();
    }
    let still = 0;
    while (still < 10) {
      await nextFrame();
      const now = look();
      still =
        JSON.stringify(now) === JSON.stringify(frames.at(-1)) ? still + 1 : 0;
      frames.push(now);
      if (frames.length > 600) throw new Error("The tabs never came to rest");
    }
    window.Animation = BrowserAnimation;
    return { before, frames, slides, step, after: look() };
  }, choices);
}

test.beforeEach(async ({ page, seed }) => {
  await page.setViewportSize({ width: 402, height: 420 });
  // CONSTRAINT: page.clock also replaces performance.now, from which motion starts its animations.
  await seed(async (account) => [
    await account.recordPeriodStart({ start: account.today() }),
  ]);
});

test("the old tab fades out in place while the new one fades in and rises, and the pill slides", async ({
  page,
}) => {
  await openToday(page);
  const { frames, slides, before, after, step } = await choose(page, [
    { path: "/calendar" },
  ]);

  const today = before.screens[0]?.title;
  const calendar = after.screens[0]?.title;
  expect(calendar).not.toBe(today);
  const outgoing = frames.flatMap(({ screens }) =>
    screens.filter(({ isOutgoing }) => isOutgoing),
  );
  const incoming = frames.flatMap(({ screens }) =>
    screens.filter(({ isOutgoing }) => !isOutgoing),
  );
  expect(new Set(outgoing.map(({ title }) => title))).toEqual(new Set([today]));
  expect(new Set(incoming.map(({ title }) => title))).toEqual(
    new Set([calendar]),
  );
  expect(outgoing.every(({ rise }) => rise === 0)).toBe(true);

  const { start, during } = slides[0] ?? {};
  expect(start?.pill).toBeCloseTo(0, 0);
  expect(during?.pill).toBeGreaterThan(1);
  expect(during?.pill).toBeLessThan(step - 1);
  const fading = during?.screens.find(({ isOutgoing }) => isOutgoing);
  const rising = during?.screens.find(({ isOutgoing }) => !isOutgoing);
  for (const screen of [fading, rising]) {
    expect(screen?.opacity).toBeGreaterThan(0);
    expect(screen?.opacity).toBeLessThan(1);
  }
  expect(rising?.rise).toBeGreaterThan(0);
  expect(rising?.rise).toBeLessThan(8);
  expect(after.pill).toBeCloseTo(step, 0);
  expect(after.screens).toMatchObject([
    { title: calendar, isOutgoing: false, opacity: 1, rise: 0 },
  ]);
});

test("neither screen jumps while both show, from any scroll position", async ({
  page,
}) => {
  await openToday(page);
  const scrollTo = (top: number) =>
    page.evaluate(
      (y) =>
        new Promise<number>((resolve) => {
          document.addEventListener(
            "scroll",
            () => {
              resolve(window.scrollY);
            },
            { once: true },
          );
          window.scrollTo(0, y);
        }),
      top,
    );
  const expectStill = ({
    before,
    frames,
    after,
  }: Awaited<ReturnType<typeof choose>>) => {
    const places = [...before.screens, ...after.screens];
    const both = frames.filter(({ screens }) => screens.length === 2);
    expect(both.length).toBeGreaterThan(0);
    for (const { screens } of both)
      for (const { title, top } of screens)
        expect(top, title).toBeCloseTo(
          places.find((place) => place.title === title)?.top ?? Number.NaN,
          0,
        );
  };

  expect(await scrollTo(30)).toBe(30);
  expectStill(await choose(page, [{ path: "/calendar" }]));
  expect(await scrollTo(90)).toBe(90);
  expectStill(await choose(page, [{ path: "/" }]));
  expect(await page.evaluate(() => window.scrollY)).toBe(30);
  expectStill(await choose(page, [{ path: "/calendar" }]));
});

test("a third tab chosen during the slide moves the pill on from where it is", async ({
  page,
}) => {
  await openToday(page);
  const { frames, slides, step, after } = await choose(page, [
    { path: "/calendar" },
    { path: "/insights", afterPill: 5 },
  ]);

  expect(slides).toHaveLength(2);
  const { from, start } = slides[1] ?? {};
  const interruptedAt = from?.pill ?? Number.NaN;
  expect(interruptedAt).toBeLessThan(step);
  expect(start?.pill).toBeGreaterThanOrEqual(interruptedAt);
  expect(start?.pill).toBeLessThan(step);
  const pills = frames.map(({ pill }) => pill);
  expect(pills).toEqual(pills.toSorted((a, b) => a - b));
  expect(after.pill).toBeCloseTo(step * 2, 0);
});

test("several quick choices end on the last tab, alone in the page", async ({
  page,
}) => {
  await openToday(page);
  const { after, step } = await choose(
    page,
    ["/calendar", "/", "/insights", "/calendar", "/insights", "/calendar"].map(
      (path) => ({ path }),
    ),
  );
  expect(after.path).toBe("/calendar");
  expect(after.pill).toBeCloseTo(step, 0);
  expect(after.screens).toMatchObject([
    { isOutgoing: false, opacity: 1, rise: 0 },
  ]);
  await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName(
    /\d{4}$/u,
  );
  await expect(tab(page, "Calendar")).toHaveAttribute("aria-current", "page");
  await tab(page, "Today").tap();
  await expect(
    page.getByRole("heading", { name: "Your period started" }),
  ).toBeVisible();
});

test("the outgoing screen can be neither pressed nor focused nor read", async ({
  page,
  focusByKeyboard,
}) => {
  await openToday(page);
  await focusByKeyboard(tab(page, "Calendar"));
  const outgoing = await page.evaluate(async () => {
    const settings = document.querySelector<HTMLElement>(
      "a[aria-label=Settings]",
    );
    const link = document.querySelector<HTMLElement>('nav a[href="/calendar"]');
    if (!settings || !link) throw new Error("Today is not open");
    window.scrollTo(0, 0);
    const { x, y, width, height } = settings.getBoundingClientRect();
    const pressed = () =>
      settings.contains(
        document.elementFromPoint(x + width / 2, y + height / 2),
      );
    const wasPressed = pressed();
    link.click();
    await new Promise(requestAnimationFrame);
    settings.focus();
    return {
      wasPressed,
      isShown: settings.checkVisibility(),
      isPressed: pressed(),
      isFocused: document.activeElement === settings,
      keepsTabFocus: document.activeElement === link,
      isInert: settings.closest("[inert]") !== null,
    };
  });
  expect(outgoing).toEqual({
    wasPressed: true,
    isShown: true,
    isPressed: false,
    isFocused: false,
    keepsTabFocus: true,
    isInert: true,
  });
});

test("with reduced motion the tab and the pill change at once", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openToday(page);
  const { frames, step } = await choose(page, [{ path: "/calendar" }]);
  const [first] = frames;
  expect(first?.pill).toBeCloseTo(step, 0);
  expect(first?.screens.filter(({ isShown }) => isShown)).toMatchObject([
    { isOutgoing: false, opacity: 1, rise: 0 },
  ]);
  await expect(page.locator("main")).toHaveCount(1);
});

test("a back gesture that the browser animated changes the tab at once", async ({
  page,
}) => {
  await openToday(page);
  await choose(page, [{ path: "/calendar" }]);
  const today = await page.evaluate(async () => {
    Object.defineProperty(PopStateEvent.prototype, "hasUAVisualTransition", {
      get: () => true,
    });
    const gone = new Promise((resolve) => {
      window.addEventListener("popstate", resolve, { once: true });
    });
    history.back();
    await gone;
    await new Promise(requestAnimationFrame);
    const main = document.querySelector("main:not([inert] *)");
    const pill = document.querySelector("nav li[aria-hidden=true]");
    const opened = document.querySelector("nav a[href='/']");
    if (!main?.parentElement?.parentElement || !pill || !opened)
      throw new Error("No tab is open");
    return {
      opacity: getComputedStyle(main.parentElement.parentElement).opacity,
      shownScreens: [...document.querySelectorAll("main")].filter((screen) =>
        screen.checkVisibility(),
      ).length,
      pillIsOnToday:
        Math.abs(
          pill.getBoundingClientRect().x - opened.getBoundingClientRect().x,
        ) < 1,
    };
  });
  expect(today).toEqual({ opacity: "1", shownScreens: 1, pillIsOnToday: true });

  const { slides, step } = await choose(page, [{ path: "/calendar" }]);
  expect(slides[0]?.during.pill).toBeGreaterThan(1);
  expect(slides[0]?.during.pill).toBeLessThan(step - 1);
});

test("going back with a sheet open takes the sheet away at once", async ({
  page,
}) => {
  await openToday(page);
  await choose(page, [{ path: "/calendar" }]);
  await choose(page, [{ path: "/" }]);
  await page.getByRole("button", { name: "Add last day" }).tap();
  await expect(page.getByRole("dialog")).toBeVisible();
  const back = await page.evaluate(async () => {
    const gone = new Promise((resolve) => {
      window.addEventListener("popstate", resolve, { once: true });
    });
    history.back();
    await gone;
    await new Promise(requestAnimationFrame);
    return {
      path: location.pathname,
      isFading: document.querySelector("main:is([inert] *)") !== null,
      sheets: document.querySelectorAll("[role=dialog]").length,
    };
  });
  expect(back).toEqual({ path: "/calendar", isFading: true, sheets: 0 });
});
