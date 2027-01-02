import { expect, type Locator, type Page } from "@playwright/test";
import { type Seed, test } from "./journey.ts";

const day = (page: Page, name: string) =>
  page.getByRole("button", { name: new RegExp(`^${name}`) });
const turn = (page: Page, name: "Previous month" | "Next month") =>
  page.getByRole("button", { name, exact: true });

const december: Seed = async (account) => [
  await account.recordPeriodStart({ start: "2026-11-29", end: "2026-12-03" }),
  await account.setObservationField({
    date: "2026-12-14",
    expectedRevision: undefined,
    field: "mood",
    value: ["calm", "sad"],
  }),
];

async function openCalendar(page: Page, seed: (record: Seed) => Promise<void>) {
  await page.clock.setFixedTime("2026-12-22T12:00:00");
  await seed(december);
  await page.goto("/calendar");
  await expect(page.getByRole("button", { name: "Log today" })).toBeVisible();
  await expect(page.locator(".history-placeholder")).toHaveCount(0);
}

const framesAfterTap = (target: Locator, tapAgainAfter?: number) =>
  target.evaluate(async (button, again) => {
    const isLeaving = (element: Element) => element.closest("[inert]") !== null;
    const opacityOf = (element: Element | null): number =>
      element
        ? Number(getComputedStyle(element).opacity) *
          opacityOf(element.parentElement)
        : 1;
    const look = (element: Element) => {
      const { left, top, width, height, bottom } =
        element.getBoundingClientRect();
      return {
        text: element.textContent,
        isLeaving: isLeaving(element),
        opacity: opacityOf(element),
        left,
        top,
        width,
        height,
        bottom,
      };
    };
    const all = (selector: string) => [...document.querySelectorAll(selector)];
    const read = () => {
      const months = all("main ol");
      const cover = all("[data-marker]").find((one) => !isLeaving(one));
      const circle = /circle\(([\d.]+)px at ([\d.]+)% ([\d.]+)px\)/.exec(
        cover ? getComputedStyle(cover).clipPath : "",
      );
      const card = months[0]?.closest(".shadow-card");
      return {
        months: months.map(look),
        card: card && {
          ...look(card),
          isClipped: getComputedStyle(card).overflowX === "clip",
        },
        marker: cover &&
          circle && {
            radius: Number(circle[1]),
            x: (Number(circle[2]) / 100) * cover.clientWidth,
            y: Number(circle[3]),
          },
        headings: all("main h2").map(look),
        lines: all("main p:not([role])")
          .filter(({ textContent }) => textContent.startsWith("No period"))
          .map(look),
        groups: all("[role=dialog] h4").map(look),
        opener: all("[role=dialog] button[aria-expanded]").map(look),
        scroll: document.documentElement.scrollTop,
      };
    };
    const tap = () => {
      (button as HTMLElement).click();
    };
    const before = read();
    const frames: (typeof before)[] = [];
    tap();
    let still = 0;
    while (still < 8 && frames.length < 300) {
      await new Promise(requestAnimationFrame);
      if (frames.length === again) tap();
      await Promise.resolve();
      const now = read();
      still =
        JSON.stringify(now) === JSON.stringify(frames.at(-1)) ? still + 1 : 0;
      frames.push(now);
    }
    return { before, frames };
  }, tapAgainAfter);

type Look = Awaited<
  ReturnType<typeof framesAfterTap>
>["frames"][number]["months"][number];

const present = (looks: readonly Look[]) =>
  looks.filter(({ isLeaving }) => !isLeaving);
const leaving = (looks: readonly Look[]) =>
  looks.filter(({ isLeaving }) => isLeaving);

for (const { name, side, addedHeight } of [
  { name: "Previous month", side: -1, addedHeight: 62 },
  { name: "Next month", side: 1, addedHeight: 0 },
] as const)
  test(`${name} slides in from its side of time, and the page below follows`, async ({
    page,
    seed,
  }) => {
    await openCalendar(page, seed);
    const { before, frames } = await framesAfterTap(turn(page, name));
    const rest = before.months[0]?.left ?? 0;
    const sliding = frames.filter(({ months }) => months.length === 2);
    expect(sliding).not.toEqual([]);
    for (const { months, card } of sliding) {
      const [arriving] = present(months);
      const [left] = leaving(months);
      expect(card?.isClipped).toBe(true);
      expect(((arriving?.left ?? 0) - rest) * side).toBeGreaterThan(-1);
      expect(((left?.left ?? 0) - rest) * side).toBeLessThan(1);
    }
    const last = frames.at(-1);
    expect(last?.months).toMatchObject([{ left: rest, opacity: 1 }]);
    expect(last?.card?.isClipped).toBe(false);
    expect(last?.scroll).toBe(before.scroll);

    const from = before.card?.height ?? 0;
    const to = last?.card?.height ?? 0;
    expect(to - from).toBeCloseTo(addedHeight, 0);
  });

test("turning months quickly ends on the last month with no earlier days left", async ({
  page,
  seed,
}) => {
  await openCalendar(page, seed);
  const previous = turn(page, "Previous month");
  const { frames } = await framesAfterTap(previous, 4);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "October 2026",
  );
  expect(frames.at(-1)?.months).toHaveLength(1);
  await expect(page.getByRole("list", { name: "October 2026" })).toBeVisible();
  await expect(page.locator("main ol > li")).toHaveCount(31);
});

test("turning back during the slide returns to the same month", async ({
  page,
  seed,
}) => {
  await openCalendar(page, seed);
  await turn(page, "Next month").evaluate(async (next) => {
    const back = document.querySelector<HTMLElement>(
      "[aria-label='Previous month']",
    );
    const frame = () => new Promise(requestAnimationFrame);
    (next as HTMLElement).click();
    await frame();
    await frame();
    back?.click();
  });
  await expect(page.locator("main ol")).toHaveCount(1);
  await expect(page.locator("main ol > li")).toHaveCount(31);
  await expect(page.getByRole("list", { name: "December 2026" })).toBeVisible();
});

test("the marker slides to the chosen day and alone turns numbers white", async ({
  page,
  seed,
}) => {
  await openCalendar(page, seed);
  const placeOf = (name: string) =>
    day(page, name).evaluate((button) => {
      const number = button.querySelector(".h-8");
      const month = button.closest("ol")?.getBoundingClientRect();
      if (!number || !month) throw new Error("The day is not shown");
      const { left, top, width, height } = number.getBoundingClientRect();
      return {
        x: left + width / 2 - month.left,
        y: top + height / 2 - month.top,
      };
    });
  const from = await placeOf("Tuesday, December 22");
  const to = await placeOf("Saturday, December 19");

  const { before, frames } = await framesAfterTap(
    day(page, "Saturday, December 19"),
  );
  expect(before.marker?.x).toBeCloseTo(from.x, 0);
  expect(before.marker?.y).toBeCloseTo(from.y, 0);
  const xs = frames.map(({ marker }) => marker?.x ?? 0);
  expect(xs).toEqual([...xs].sort((one, other) => one - other));
  expect(frames.at(-1)?.marker?.x).toBeCloseTo(to.x, 0);
  expect(frames.at(-1)?.marker?.y).toBeCloseTo(to.y, 0);
  expect(frames.at(-1)?.marker?.radius).toBeCloseTo(16, 0);

  const numbers = await page.locator("[data-marker]").evaluate((cover) => {
    const look = (number: Element) => {
      const { left, top, width } = number.getBoundingClientRect();
      const { color, fontWeight } = getComputedStyle(number);
      return { at: [left, top, width].map(Math.round), color, fontWeight };
    };
    const under = [...document.querySelectorAll("main ol button .h-8")];
    return {
      white: getComputedStyle(cover).color,
      over: [...cover.querySelectorAll(".h-8")].map(look),
      under: under.map(look),
    };
  });
  expect(numbers.over).toHaveLength(31);
  expect(numbers.under.map(({ color }) => color)).not.toContain(numbers.white);
  expect(numbers.over).toEqual(
    numbers.under.map((number) => ({ ...number, color: numbers.white })),
  );
});

test("a changed day card leaves only the new day", async ({ page, seed }) => {
  await openCalendar(page, seed);
  const { frames } = await framesAfterTap(day(page, "Saturday, December 26"));
  expect(frames.at(-1)?.headings).toMatchObject([{ opacity: 1 }]);

  await day(page, "Monday, December 14").tap();
  await expect(page.getByRole("definition")).toHaveText(["Calm, Sad"]);
  await expect(page.locator(".history-placeholder")).toHaveCount(0);
});

test("cards that come or go leave only what the month shows", async ({
  page,
  seed,
}) => {
  await openCalendar(page, seed);
  const gone = await framesAfterTap(turn(page, "Previous month"));
  expect(gone.before.headings).toHaveLength(1);
  expect(gone.frames.at(-1)?.headings).toHaveLength(0);

  const line = await framesAfterTap(turn(page, "Previous month"));
  expect(line.frames.at(-1)?.lines).toMatchObject([
    { text: "No period recorded in October.", opacity: 1 },
  ]);
});

async function openProtection(
  page: Page,
  seed: (record: Seed) => Promise<void>,
) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.setFixedTime("2026-12-22T12:00:00");
  await seed(async (account) => [
    await account.setSexualActivityVisibility({ enabled: true }),
  ]);
  await page.goto("/calendar");
  await page.getByRole("button", { name: "Log today" }).tap();
  await page.getByRole("button", { name: "Add encounter" }).tap();
  const opener = page.getByRole("button", { name: "Choose methods" });
  await opener.scrollIntoViewIfNeeded();
  return page.locator("[role=dialog] button[aria-expanded]");
}

async function allowMotion(page: Page) {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.evaluate(async () => {
    for (let frame = 0; frame < 3; frame += 1)
      await new Promise(requestAnimationFrame);
  });
}

const openerTop = ({
  opener: [button],
}: Awaited<ReturnType<typeof framesAfterTap>>["before"]) => button?.top ?? 0;

test("protection methods open and close in place", async ({ page, seed }) => {
  const opener = await openProtection(page, seed);
  await allowMotion(page);
  const open = await framesAfterTap(opener);
  const closedTop = openerTop(open.before);
  const openTop = openerTop(open.frames.at(-1) ?? open.before);
  expect(openTop - closedTop).toBeGreaterThan(200);
  const close = await framesAfterTap(opener);
  const closed = close.frames.at(-1) ?? close.before;
  expect(openerTop(closed)).toBeCloseTo(closedTop, 0);
  expect(closed.groups).toHaveLength(open.before.groups.length);
});

test("a second tap while protection methods open reverses it", async ({
  page,
  seed,
}) => {
  const opener = await openProtection(page, seed);
  await allowMotion(page);
  const { before, frames } = await framesAfterTap(opener, 6);
  const last = frames.at(-1) ?? before;
  expect(openerTop(last)).toBeCloseTo(openerTop(before), 0);
  expect(last.groups).toHaveLength(before.groups.length);
  await expect(opener).toHaveAttribute("aria-expanded", "false");
});

test("with reduced motion Calendar changes at once", async ({ page, seed }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openCalendar(page, seed);
  for (const target of [
    day(page, "Saturday, December 26"),
    turn(page, "Previous month"),
  ]) {
    const { frames } = await framesAfterTap(target);
    for (const frame of frames.slice(1)) expect(frame).toEqual(frames.at(-1));
  }
});

test("with reduced motion protection methods open at once", async ({
  page,
  seed,
}) => {
  const opener = await openProtection(page, seed);
  const { frames } = await framesAfterTap(opener);
  const last = frames.at(-1);
  expect(last?.groups.length).toBeGreaterThan(3);
  for (const frame of frames.slice(1)) expect(frame).toEqual(last);
});
