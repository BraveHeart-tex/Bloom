# Component tests and journeys

How to write the two UI tiers. Tiers, rules and budgets for every test are in
[testing](testing.md).

## Component tests

A component test proves what a view shows and does: its states, names, keyboard actions and
structural accessibility. The file extension picks the environment: `.test.tsx` runs under jsdom
and `.test.ts` stays in Node, both in the `app` project with its budgets. Render through
`apps/web/src/test-support/render-component.ts`, which unmounts after the test:

```tsx
import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { renderComponent } from "../test-support/render-component.ts";
import { PauseSwitch } from "./pause-switch.tsx";

test("Space turns the pause on", async () => {
  const { user, expectAccessible } = renderComponent(<PauseSwitch />);
  await user.tab();
  await user.keyboard(" ");
  expect(await screen.findByRole("switch", { checked: true })).toBeDefined();
  await expectAccessible();
});
```

Query by role and name, as a person using assistive technology would. `expectAccessible` runs axe
on the document and names each rule that fails. It skips the rules jsdom cannot judge because it
computes no layout (`color-contrast`, `scrollable-region-focusable`) and `region`, which judges a
whole page rather than one component; prove those in a browser test. Both axe checks exclude only
Base UI's focus guards (`outsideFocusGuards`), which have no name in Safari. jsdom runs no transition
and no touch, and component tests report reduced motion, so a changed tab shows at once: prove a sheet's focus trap, swipe and motion in a journey.

## Journeys

A journey proves what only a real browser shows across views: routes, reloads, touch, focus and
storage. Write one in `apps/web/browser-tests/<name>.journey.spec.ts` with the `test` from
`journey.ts`; it supplies everything except the seed and the steps:

```ts
import { expect } from "@playwright/test";
import { test } from "./journey.ts";

test("Calendar opens by keyboard", async ({ page, seed, focusByKeyboard }) => {
  await page.clock.setFixedTime("2026-06-20T12:00:00");
  await seed(async (account) => [
    await account.recordPeriodStart({ start: "2026-06-14" }),
  ]);
  await page.goto("/");
  await focusByKeyboard(page.getByRole("link", { name: "Calendar" }));
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "June 2026" })).toBeVisible();
});
```

### Journey server and fixtures

- **Server:** `pnpm test:browser <file>` builds the app and serves it from the local Worker on a
  free port, so routes and CSP match production. It needs no earlier build or running server.
- **`seed`** marks the synthetic account for offline access and runs the callback in the page
  against the real local commands. Return every command result: one that did not commit fails
  the test. Seed before `page.goto`. Without a callback, it restores a pristine IndexedDB
  snapshot initialized lazily once per Playwright worker, into the test's fresh context. The
  snapshot stays in memory; callbacks always use the real-command harness. Every seed
  records onboarding as closed, so Today opens with nothing over it; pass
  `{ isOnboardingOpen: true }` as the second argument to leave it open. Seeding preserves
  the page's fixed clock. Skip `seed` for a device without a marker.
- **`storage()`** returns the records of every database, by database and store name.
- **`focusByKeyboard(target)`** tabs to the control and fails unless its focus is visible.
- **`expectKeyboardInside(sheet)`** fails unless Tab wraps inside the sheet that just opened.
- **`swipeDown(sheet)`** swipes an open sheet down from its grabber with synthetic touch events.

### Page checks

- **`checkPage()`** runs axe, the touch-target check and the reduced-motion check on the current
  state. Call it on each state the journey leaves, such as an open dialog; the final page is
  checked for you. A problem does not stop the journey: the test fails at the end, with a
  screenshot of each checked state that had one.
  Axe is injected once per document; every call runs a fresh audit, including after mutations
  and reloads.
  - **Touch targets:** every visible link, button and form control is at least 44x44 CSS px. A
    form control inside a label is measured with its label.
  - **Reduced motion:** with the preference emulated, no CSS animation or transition lasts longer
    than 0 s, so `0.01ms` fails, and no script animation runs forever. A script animation that ends
    by itself is not seen.
- **`expectDistinctInGrayscale({ period, predicted })`** screenshots one locator per state and
  fails naming each pair that looks the same in grayscale. Give every state the same size and text:
  a different label or day number already makes two states differ. It keeps the CSP enforced. A
  direct `page.screenshot()` or `locator.screenshot()` fails the journey, because Playwright adds
  an inline style that the CSP refuses.

### Motion and browser conditions

- **Motion:** journeys run with real motion by default. A sheet takes 617 ms to slide in and Playwright
  waits for it before each tap, so a journey that opens a sheet without testing its motion starts with
  `await page.emulateMedia({ reducedMotion: "reduce" })`, before the first `page.goto`. Keep real
  motion in a test that proves motion: the sheet slide test in `today.journey.spec.ts`, and the
  Calendar and Today swipe tests that run without that call.
  Never use `page.clock` in a test that measures motion: it also replaces `performance.now`, so script
  animations start late.
- **Never assert a moment of an animation:** no value partway, no count of frames in between, no seek
  through `currentTime`. A slow CI runner can draw one frame where a laptop draws twenty, and WebKit can
  report another time than it paints. Assert what holds at any frame rate: the state at rest, also after an
  interruption; that what leaves is inert; that content does not jump; and that reduced motion is instant.
  Speeds and curves are proven by `motion-values.test.ts`, the `bloom/motion-values` lint rule and the
  visual review.
- **Installed app:** Playwright WebKit emulates neither safe-area insets nor standalone display, so
  a journey only imitates the installed app: once the page is open, set `--inset-top` to `62px` and
  `--inset-bottom` to `34px` on the root element with `style.setProperty`. The layout reads insets
  only through the `--inset-*` properties of `app.css`, which default to `env()`. That the device
  reports those insets is proven on a real iPhone.
- **Service worker:** journeys block it, because `page.route` cannot see a request a worker answers.
  `offline.journey.spec.ts` allows it and serves the build through `deployed-app.ts`, which can go
  offline, fail or hold one file, or switch to the next build. It uses an on-disk profile: WebKit's in-memory
  storage loses the files of a failed install.
- **Session status** answers `signed-out` by default, faked at the browser's network edge because
  the local Worker has no bindings there. Override it with
  `page.route("**/api/session/status", ...)`.

### Checks after the steps

- **Automatic checks** run after the steps: `checkPage()` on the final page; no request to another
  origin; no CSP violation, console error or uncaught error; no calendar date or account ID in a
  visited URL or title. Never repeat them on the final page.
- **On failure** the output names a screenshot and a page snapshot. There is no video or trace.
- Use synthetic data only, `tap()` for touch, and a fresh page per test.
