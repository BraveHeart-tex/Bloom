import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { test } from "./journey.ts";

const lookOf = (button: Locator) =>
  button.evaluate(async (element) => {
    const animations = element.getAnimations();
    for (const animation of animations) {
      if (
        animation instanceof CSSTransition &&
        ["scale", "background-color"].includes(animation.transitionProperty)
      )
        animation.updatePlaybackRate(100);
    }
    await Promise.allSettled(animations.map(({ finished }) => finished));
    const { backgroundColor, scale } = getComputedStyle(element);
    return { fill: backgroundColor, scale };
  });

async function pressAndRelease(page: Page, button: Locator, pressed: string) {
  await button.hover();
  const rest = await lookOf(button);
  expect(rest.fill).not.toBe(pressed);
  await page.evaluate(() => {
    window.addEventListener(
      "click",
      (event) => {
        event.stopPropagation();
      },
      { capture: true, once: true },
    );
  });
  await page.mouse.down();
  expect(await lookOf(button)).toEqual({ fill: pressed, scale: "0.95" });
  await page.mouse.up();
  expect(await lookOf(button)).toEqual(rest);
}

const rose = "rgb(143, 26, 67)";
const pink = "rgb(255, 203, 219)";
const grey = "rgb(235, 235, 235)";
const red = "rgb(140, 29, 24)";

test("a button of each Bloom variant squishes and changes its fill while pressed", async ({
  page,
  seed,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.setFixedTime("2026-12-22T12:00:00");
  await seed();
  await page.goto("/calendar");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const day = page.getByRole("button", { name: "Friday, December 11" });
  await day.tap();
  await day.tap();
  await button("Record period").tap();
  await page.getByRole("button", { name: "Tuesday, December 15" }).tap();

  await page.emulateMedia({ reducedMotion: null });
  await pressAndRelease(page, button("Remove last day"), pink);
  await pressAndRelease(page, button("Save period"), rose);
  await pressAndRelease(page, button("Cancel"), pink);
  await button("Cancel").tap();
  await pressAndRelease(page, button("Record period"), pink);
  await pressAndRelease(page, button("Done"), pink);
});

test("the buttons that edit and delete a period squish too", async ({
  page,
  seed,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.setFixedTime("2026-12-22T12:00:00");
  await seed(async (account) => [
    await account.recordPeriodStart({ start: "2026-12-04", end: "2026-12-08" }),
  ]);
  await page.goto("/calendar");
  const day = page.getByRole("button", {
    name: "Saturday, December 5, period",
  });
  await day.tap();
  await day.tap();
  const edit = page.getByRole("button", { name: "Edit", exact: true });
  const remove = page.getByRole("button", { name: "Delete period" });

  await page.emulateMedia({ reducedMotion: null });
  await pressAndRelease(page, edit, pink);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await edit.tap();
  await page.emulateMedia({ reducedMotion: null });
  await pressAndRelease(page, remove, pink);
  await remove.tap();
  await pressAndRelease(page, remove, red);
});

test("Continue with Google squishes, still opens from its edge, and does nothing when disabled", async ({
  page,
}) => {
  await page.route("**/api/auth/start", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<html lang="en"><title>Google</title><main><h1>Choose an account</h1></main></html>',
    }),
  );
  await page.goto("/");
  const google = page.getByRole("button", { name: "Continue with Google" });
  await pressAndRelease(page, google, grey);

  await google.evaluate((element) => element.toggleAttribute("disabled"));
  const box = await google.boundingBox();
  if (!box) throw new Error("Continue with Google has no box");
  await page.mouse.move(box.x + 2, box.y + box.height / 2);
  const rest = await lookOf(google);
  await page.mouse.down();
  expect(await lookOf(google)).toEqual({ ...rest, scale: "none" });
  await page.mouse.up();
  await google.evaluate((element) => element.toggleAttribute("disabled"));

  await page.mouse.down();
  expect((await lookOf(google)).scale).toBe("0.95");
  await page.mouse.up();
  await expect(
    page.getByRole("heading", { name: "Choose an account" }),
  ).toBeVisible();
});

test("with reduced motion a pressed button only changes its fill", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const google = page.getByRole("button", { name: "Continue with Google" });
  await google.hover();
  await page.mouse.down();
  expect(await lookOf(google)).toEqual({ fill: grey, scale: "none" });
  await expect(google).toHaveCSS("transition-property", "none");
});
