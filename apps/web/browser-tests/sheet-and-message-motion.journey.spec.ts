import { expect, type Locator, type Page } from "@playwright/test";
import { test } from "./journey.ts";
import { refuseNextWrite } from "./refuse-next-write.ts";

const lookAt = 100;
const doneByThen = { small: 0.598, medium: 0.456, large: 0.401 };

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

function slide(trigger: Locator, time: number) {
  return trigger.evaluate(async (opener: HTMLElement, at) => {
    const sheet = () => document.querySelector<HTMLElement>("[role=dialog]");
    const left = (part: HTMLElement) =>
      new DOMMatrix(getComputedStyle(part).transform).f / part.offsetHeight;
    const before = sheet();
    const from = before ? left(before) : 1;
    opener.click();
    for (let frame = 0; frame < 60; frame += 1) {
      await new Promise(requestAnimationFrame);
      const part = sheet();
      const moving = part
        ?.getAnimations()
        .find(
          (animation) =>
            animation instanceof CSSTransition &&
            animation.transitionProperty === "transform",
        );
      if (!part || !moving) continue;
      moving.pause();
      moving.currentTime = 0;
      const start = left(part);
      moving.currentTime = at;
      const during = left(part);
      return { from, start, during };
    }
    throw new Error("The sheet did not slide");
  }, time);
}

const finishSlide = (page: Page) =>
  page.evaluate(() => {
    for (const animation of document.getAnimations()) animation.finish();
  });

test("a sheet opens at large, closes at small and reopens from where it is", async ({
  page,
  seed,
}) => {
  await seed();
  await page.goto("/");
  const record = button(page, "Record period");
  await expect(record).toBeVisible();

  const opening = await slide(record, lookAt);
  expect(opening.start).toBeCloseTo(1, 1);
  expect(1 - opening.during).toBeCloseTo(doneByThen.large, 1);
  await finishSlide(page);

  const closing = await slide(button(page, "Cancel"), lookAt);
  expect(closing.start).toBeCloseTo(0, 1);
  expect(closing.during).toBeCloseTo(doneByThen.small, 1);

  const reopening = await slide(
    page.locator("main button", { hasText: "Record period" }),
    lookAt,
  );
  expect(reopening.from).toBeCloseTo(closing.during, 2);
  expect(reopening.start).toBeCloseTo(reopening.from, 1);
  expect(reopening.during).toBeLessThan(reopening.start);
  await finishSlide(page);
  await expect(button(page, "Cancel")).toBeInViewport();
});

interface Look {
  readonly opacity: number;
  readonly rise: number;
  readonly top: number;
}

function message(
  trigger: Locator,
  name: string,
  phase: "enters" | "leaves",
): Promise<{
  readonly before: number | undefined;
  readonly during: Look | undefined;
}> {
  return trigger.evaluate(
    async (pressed: HTMLElement, { control, isLeaving, at }) => {
      const shown = () =>
        [...document.querySelectorAll("button")].find(
          (part) =>
            part.textContent === control &&
            part.checkVisibility() &&
            (part.closest("[inert]") !== null) === isLeaving,
        );
      const old = [...document.querySelectorAll("button")].find(
        ({ textContent }) => textContent === control,
      );
      const before = old?.getBoundingClientRect().top;
      pressed.click();
      for (let frame = 0; frame < 20; frame += 1) {
        await new Promise(requestAnimationFrame);
        for (
          let part: Element | null | undefined = shown();
          part;
          part = part.parentElement
        ) {
          const fade: Animation | undefined = part
            .getAnimations()
            .find(
              ({ effect }) =>
                effect instanceof KeyframeEffect &&
                effect.getKeyframes().some((step) => "opacity" in step),
            );
          if (!fade) continue;
          const top = shown()?.getBoundingClientRect().top ?? 0;
          const { transform } = getComputedStyle(part);
          fade.pause();
          fade.currentTime = at;
          const opacity = Number(getComputedStyle(part).opacity);
          fade.play();
          return {
            before,
            during: { opacity, rise: new DOMMatrix(transform).f, top },
          };
        }
      }
      return { before, during: undefined };
    },
    { control: name, isLeaving: phase === "leaves", at: lookAt },
  );
}

async function openDay(page: Page) {
  await page.getByRole("button", { name: /, today/ }).tap();
}

const messages = [
  {
    kind: "floating alert",
    path: "/settings",
    control: "Retry",
    prepare: async (page: Page) => {
      await expect(page.getByRole("switch")).toBeChecked();
      await refuseNextWrite(page, "settings");
    },
    trigger: (page: Page) => page.getByRole("switch"),
  },
  {
    kind: "band alert",
    path: "/calendar",
    control: "Retry",
    prepare: async (page: Page) => {
      await openDay(page);
      await refuseNextWrite(page);
    },
    trigger: (page: Page) => button(page, "Light"),
  },
  {
    kind: "undo toast",
    path: "/calendar",
    control: "Undo",
    prepare: async (page: Page) => {
      await openDay(page);
      await button(page, "Headache").tap();
      await button(page, "Severe").tap();
      await expect(
        page.getByRole("dialog").getByRole("status").first(),
      ).toHaveText("Saved");
    },
    trigger: (page: Page) => button(page, "Remove Headache"),
  },
];

for (const { kind, path, control, prepare, trigger } of messages) {
  test(`the ${kind} enters at medium and leaves at small in its place`, async ({
    page,
    seed,
  }) => {
    await seed();
    await page.goto(path);
    await prepare(page);

    const { during: entering } = await message(
      trigger(page),
      control,
      "enters",
    );
    expect(entering?.opacity).toBeCloseTo(doneByThen.medium, 1);
    expect(entering?.rise).toBeLessThan(0);
    await expect(button(page, control)).toBeInViewport({ ratio: 0.99 });
    await button(page, control).click({ trial: true });

    const { before, during: leaving } = await message(
      button(page, control),
      control,
      "leaves",
    );
    expect(1 - (leaving?.opacity ?? 1)).toBeCloseTo(doneByThen.small, 1);
    expect(Math.abs((leaving?.top ?? 0) - (before ?? 0))).toBeLessThan(1.5);
    await expect(page.getByText(control, { exact: true })).toHaveCount(0);
  });

  test(`with reduced motion the ${kind} appears and disappears at once`, async ({
    page,
    seed,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await seed();
    await page.goto(path);
    await prepare(page);

    const entered = await message(trigger(page), control, "enters");
    expect(entered.during).toBeUndefined();
    await expect(button(page, control)).toBeInViewport({ ratio: 0.99 });
    const left = await message(button(page, control), control, "leaves");
    expect(left.during).toBeUndefined();
    await expect(button(page, control)).toBeHidden();
  });
}

test("an alert that replaces the undo toast takes its final place at once", async ({
  page,
  seed,
}) => {
  await seed();
  await page.goto("/calendar");
  await openDay(page);
  await button(page, "Headache").tap();
  await button(page, "Severe").tap();
  await button(page, "Remove Headache").tap();
  await expect(button(page, "Undo")).toBeVisible();
  await refuseNextWrite(page, "dailyObservations");

  const heights = await button(page, "Light").evaluate(
    async (choice: HTMLElement) => {
      const undo = [...document.querySelectorAll("button")].find(
        ({ textContent }) => textContent === "Undo",
      );
      choice.click();
      let alert: Element | null = null;
      while (!alert) {
        await new Promise(requestAnimationFrame);
        alert = document.querySelector("[role=alert]:not([inert])");
      }
      const height = () => alert.parentElement?.offsetHeight;
      const isToastLeaving = undo?.isConnected;
      const atFirst = height();
      while (undo?.isConnected) await new Promise(requestAnimationFrame);
      return { isToastLeaving, atFirst, settled: height() };
    },
  );
  expect(heights.isToastLeaving).toBe(true);
  expect(heights.atFirst).toBe(heights.settled);
});
