import { expect } from "@playwright/test";
import { holdHistory } from "./hold-history.ts";
import { test } from "./journey.ts";

test("history placeholders breathe, respect reduced motion and keep Calendar's boxes when replaced", async ({
  page,
  seed,
  checkPage,
}) => {
  await page.clock.setFixedTime("2026-12-23T12:00:00");
  await seed();
  await page.addInitScript(holdHistory, true);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Log today" })).toBeVisible();
  await checkPage();
  const shapes = page.locator(".history-placeholder");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const motion = await shapes.first().evaluate((shape) => {
    const animation = shape.getAnimations()[0];
    if (!animation?.effect) throw new Error("placeholder does not breathe");
    animation.pause();
    const timing = animation.effect.getTiming();
    const at = (time: number) => {
      animation.currentTime = time;
      return getComputedStyle(shape).opacity;
    };
    return {
      timing,
      easing: getComputedStyle(shape).animationTimingFunction,
      opacity: [at(0), at(1600), at(3200)],
    };
  });
  expect(motion.timing).toMatchObject({
    duration: 1600,
    direction: "alternate",
    iterations: Infinity,
  });
  expect(motion.easing).toBe("ease-in-out");
  expect(motion.opacity).toEqual(["1", "0.55", "1"]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(
    await shapes.evaluateAll((elements) =>
      elements.map((element) => ({
        opacity: getComputedStyle(element).opacity,
        animations: element.getAnimations().length,
      })),
    ),
  ).toEqual(
    Array.from({ length: 11 }, () => ({ opacity: "1", animations: 0 })),
  );
  await page.getByRole("link", { name: "Calendar", exact: true }).tap();
  await expect(
    page.getByRole("heading", { name: "December 2026" }),
  ).toBeVisible();
  await checkPage();
  const card = page.locator("main > div").filter({ has: shapes }).last();
  const before = await card.boundingBox();
  const blank = await shapes.last().boundingBox();
  expect(blank?.y).toBeGreaterThan((before?.y ?? 0) + (before?.height ?? 0));
  const discs = await card
    .locator(".history-placeholder")
    .evaluateAll((elements) =>
      elements.map(
        (element) => element.getBoundingClientRect().toJSON() as DOMRect,
      ),
    );
  expect(discs).toHaveLength(31);
  expect((discs[6]?.y ?? 0) - (discs[0]?.y ?? 0)).toBe(62);
  await page.evaluate(() => {
    window.dispatchEvent(new Event("release-history"));
  });
  const days = page.getByRole("list", { name: "December 2026" });
  await expect(days.getByRole("button")).toHaveCount(31);
  expect(
    await page.locator("main > div").filter({ has: days }).boundingBox(),
  ).toEqual(before);
  expect(
    await days
      .getByRole("button")
      .first()
      .evaluate((element) => element.getBoundingClientRect().y + 2),
  ).toBe(discs[0]?.y);
  await expect(shapes).toHaveCount(0);
});
