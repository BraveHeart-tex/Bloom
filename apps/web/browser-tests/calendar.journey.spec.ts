import { expect, type Locator, type Page } from "@playwright/test";
import { test } from "./journey.ts";

const refuseNextWrite = (page: Page) =>
  page.evaluate(() => {
    const { prototype } = IDBObjectStore;
    const native = Object.getOwnPropertyDescriptor(prototype, "put")
      ?.value as IDBObjectStore["put"];
    prototype.put = () => {
      prototype.put = native;
      throw new DOMException("refused by the test", "QuotaExceededError");
    };
  });

async function holdStorage(page: Page) {
  const held = await page.evaluateHandle(async () => {
    const [account] = (await indexedDB.databases()).filter(({ name }) =>
      name?.startsWith("bloom-account-"),
    );
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(account?.name ?? "");
      request.onsuccess = () => {
        resolve(request.result);
      };
      request.onerror = () => {
        reject(request.error ?? new Error("IndexedDB request failed"));
      };
    });
    const lock = { isHeld: true };
    const meta = db.transaction("meta", "readwrite").objectStore("meta");
    const keepOpen = () => {
      if (lock.isHeld) meta.count().onsuccess = keepOpen;
      else db.close();
    };
    keepOpen();
    return lock;
  });
  return () =>
    held.evaluate((lock) => {
      lock.isHeld = false;
    });
}

async function expectMarkersInside(day: Locator, count = 2) {
  const { button, markers } = await day.evaluate((element) => ({
    button: element.getBoundingClientRect().toJSON() as DOMRect,
    markers: Array.from(
      element.querySelectorAll("svg"),
      (marker) => marker.getBoundingClientRect().toJSON() as DOMRect,
    ),
  }));
  expect(button.width).toBeGreaterThanOrEqual(44);
  expect(button.height).toBe(48);
  expect(markers).toHaveLength(count);
  for (const marker of markers) {
    expect(marker.top).toBeGreaterThanOrEqual(button.top + 34);
    expect(marker.bottom).toBeLessThanOrEqual(button.bottom);
    expect(marker.left).toBeGreaterThanOrEqual(button.left);
    expect(marker.right).toBeLessThanOrEqual(button.right);
  }
}

async function measureCalendar(page: Page) {
  await page.getByRole("button", { name: "Next month", exact: true }).waitFor();
  return page.getByRole("main").evaluate((main) => {
    const all = (selector: string) => [
      ...main.querySelectorAll<HTMLElement>(selector),
    ];
    const box = (element: Element | undefined) => {
      if (!element) throw new Error("Calendar part not found");
      const { top, bottom, left, right } = element.getBoundingClientRect();
      return { top, bottom, left, right };
    };
    const heading = all("h1")[0];
    const days = all("ol button");
    const labels = all("section li");
    return {
      heading: box(heading),
      headingLines:
        box(heading).bottom - box(heading).top <
        1.5 * parseFloat(getComputedStyle(heading ?? main).fontSize)
          ? "one"
          : "several",
      previous: box(all('[aria-label="Previous month"]')[0]),
      next: box(all('[aria-label="Next month"]')[0]),
      firstDay: box(days[0]),
      narrowestDay: Math.min(
        ...days.map((day) => day.getBoundingClientRect().width),
      ),
      keyColumns: new Set(labels.map((label) => box(label).left)).size,
      keyFontSize: labels[0] && getComputedStyle(labels[0]).fontSize,
      clipped: [main, ...all("h1, section, section li")]
        .filter((element) => element.scrollWidth > element.clientWidth)
        .map((element) => element.textContent),
      pageOverflow:
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
      width: document.documentElement.clientWidth,
    };
  });
}

test("a period added from its day in Calendar keeps the keyboard inside and stays after a reload", async ({
  page,
  seed,
  focusByKeyboard,
  checkPage,
  expectKeyboardInside,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.setFixedTime("2026-12-22T12:00:00");
  await seed();
  await page.goto("/calendar");
  const calendar = page.getByRole("list", { name: "November 2026" });
  const opened = calendar.getByRole("button", {
    name: /^Friday, November 6(, period)?$/,
  });
  const detail = page.getByRole("dialog", { name: "Friday, Nov 6" });
  const sheet = page.getByRole("dialog", { name: "Record period" });
  const record = detail.getByRole("button", { name: "Record period" });

  await page.getByRole("button", { name: "Previous month" }).tap();
  await focusByKeyboard(opened);
  await page.keyboard.press("Enter");
  await expect(detail).toBeVisible();
  await expect(detail.getByRole("group", { name: "Symptoms" })).toBeVisible();
  await expectKeyboardInside(detail);
  await checkPage();
  await page.keyboard.press("Escape");
  await expect(detail).toBeHidden();
  await expect(opened).toBeFocused();

  await opened.tap();
  await focusByKeyboard(record);
  await page.keyboard.press("Enter");
  await expect(sheet).toBeVisible();
  await expectKeyboardInside(sheet);
  await checkPage();
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(detail).toBeVisible();
  await expect(record).toBeFocused();

  await record.tap();
  await sheet.getByRole("button", { name: "Tuesday, November 10" }).tap();
  await sheet.getByRole("button", { name: "Save period" }).tap();
  await expect(sheet).toBeHidden();
  await expect(detail.getByText("Nov 6 to 10", { exact: true })).toBeVisible();
  await expect(detail.getByRole("status")).toHaveText("Saved");
  const done = detail.getByRole("button", { name: "Done" });
  await expect(done).toBeFocused();
  await done.tap();
  await expect(opened).toBeFocused();

  const recorded = calendar.getByRole("button", { name: /, period$/ });
  await expect(recorded).toHaveCount(5);
  await page.reload();
  await page.getByRole("button", { name: "Previous month" }).tap();
  await expect(recorded).toHaveCount(5);
});

test("a swipe closes only the sheet on top, records nothing and returns focus", async ({
  page,
  seed,
  storage,
  swipeDown,
}) => {
  await page.clock.setFixedTime("2026-12-22T12:00:00");
  await seed();
  await page.goto("/calendar");
  const before = await storage();
  const opened = page.getByRole("button", { name: "Friday, December 11" });
  const detail = page.getByRole("dialog", { name: "Friday, Dec 11" });
  const sheet = page.getByRole("dialog", { name: "Record period" });
  const record = detail.getByRole("button", { name: "Record period" });

  await opened.tap();
  await record.tap();
  await sheet.getByRole("button", { name: "Tuesday, December 15" }).tap();
  await swipeDown(sheet);
  await expect(sheet).toBeHidden();
  await expect(detail).toBeVisible();
  await expect(record).toBeFocused();

  await swipeDown(detail);
  await expect(detail).toBeHidden();
  await expect(opened).toBeFocused();
  expect(await storage()).toEqual(before);
});

test("a swipe leaves day detail open while a choice is saving and closes it afterwards", async ({
  page,
  seed,
  swipeDown,
  checkPage,
}) => {
  await page.clock.setFixedTime("2026-12-22T12:00:00");
  await seed();
  await page.goto("/calendar");
  const opened = page.getByRole("button", { name: /^Friday, December 11/ });
  const detail = page.getByRole("dialog", { name: "Friday, Dec 11" });
  const flow = detail.getByRole("group", { name: "Flow" });
  await opened.tap();
  await expect(flow).toBeVisible();
  const releaseStorage = await holdStorage(page);

  await flow.getByRole("button", { name: "Light" }).tap();
  await expect(
    flow.getByRole("button", { name: "Light", pressed: true }),
  ).toBeVisible();
  await checkPage();
  const before = await detail.boundingBox();
  await swipeDown(detail);
  await checkPage();
  expect(await detail.boundingBox()).toEqual(before);

  await releaseStorage();
  await expect(detail.getByRole("status")).toHaveText("Saved");
  await expect(detail).toBeVisible();
  await swipeDown(detail);
  await expect(detail).toBeHidden();
  await expect(opened).toBeFocused();
});

test("a swipe closes neither a deleting question nor day detail, and focus returns once deleted", async ({
  page,
  seed,
  swipeDown,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.setFixedTime("2026-12-22T12:00:00");
  await seed(async (account) => [
    await account.recordPeriodStart({ start: "2026-12-04", end: "2026-12-08" }),
  ]);
  await page.goto("/calendar");
  await page.getByRole("button", { name: /^Saturday, December 5/ }).tap();
  const detail = page.getByRole("dialog", { name: "Saturday, Dec 5" });
  const question = page.getByRole("dialog", { name: "Delete this period?" });
  await detail.getByRole("button", { name: "Edit" }).tap();
  await page.getByRole("button", { name: "Delete period" }).tap();
  await expect(question).toBeFocused();
  const releaseStorage = await holdStorage(page);

  await question.getByRole("button", { name: "Delete period" }).tap();
  const before = await question.boundingBox();
  await swipeDown(question);
  expect(await question.boundingBox()).toEqual(before);
  await expect(detail).toBeVisible();

  await releaseStorage();
  await expect(question).toBeHidden();
  await expect(detail.getByRole("status")).toHaveText("Period deleted");
  await expect(detail.getByRole("button", { name: "Done" })).toBeFocused();
});

test("a period corrected and then deleted from its day keeps the keyboard focus and stays after a reload", async ({
  page,
  seed,
  focusByKeyboard,
  checkPage,
  expectKeyboardInside,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.setFixedTime("2026-12-22T12:00:00");
  await seed(async (account) => [
    await account.recordPeriodStart({ start: "2026-12-04", end: "2026-12-08" }),
  ]);
  await page.goto("/calendar");
  const recorded = page
    .getByRole("list", { name: "December 2026" })
    .getByRole("button", { name: /, period$/ });
  const opened = recorded.filter({ hasText: "Saturday, December 5" });
  const detail = page.getByRole("dialog", { name: "Saturday, Dec 5" });
  const sheet = page.getByRole("dialog", { name: "Edit period" });
  const question = page.getByRole("dialog", { name: "Delete this period?" });
  const edit = detail.getByRole("button", { name: "Edit" });
  const done = detail.getByRole("button", { name: "Done" });

  await opened.tap();
  await focusByKeyboard(edit);
  await page.keyboard.press("Enter");
  await expect(sheet).toBeVisible();
  await expectKeyboardInside(sheet);
  await checkPage();
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(edit).toBeFocused();

  await edit.tap();
  await sheet.getByRole("button", { name: "Monday, December 7" }).tap();
  await sheet.getByRole("button", { name: /^First day/ }).tap();
  await sheet
    .getByRole("button", { name: "Thursday, December 3", exact: true })
    .tap();
  await sheet.getByRole("button", { name: "Save period" }).tap();
  await expect(detail.getByText("Dec 3 to 7", { exact: true })).toBeVisible();
  await expect(done).toBeFocused();
  await page.reload();
  await expect(recorded).toHaveText([/ 3,/, / 4,/, / 5,/, / 6,/, / 7,/]);

  await opened.tap();
  await expect(detail.getByText("Dec 3 to 7", { exact: true })).toBeVisible();
  await edit.tap();
  await focusByKeyboard(sheet.getByRole("button", { name: "Delete period" }));
  await page.keyboard.press("Enter");
  await expect(question).toBeFocused();
  await expectKeyboardInside(question);
  await checkPage();
  await page.keyboard.press("Escape");
  await expect(question).toBeHidden();
  await expect(edit).toBeFocused();

  await edit.tap();
  await sheet.getByRole("button", { name: "Delete period" }).tap();
  await question.getByRole("button", { name: "Delete period" }).tap();
  await expect(question).toBeHidden();
  await expect(detail.getByRole("status")).toHaveText("Period deleted");
  await expect(done).toBeFocused();
  await done.tap();
  await expect(recorded).toHaveCount(0);
});

test("an overlap keeps the keyboard inside its dialog, and the unsaved dates come back once the recorded period is edited", async ({
  page,
  seed,
  focusByKeyboard,
  checkPage,
  expectKeyboardInside,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.setFixedTime("2026-12-22T12:00:00");
  await seed(async (account) => [
    await account.recordPeriodStart({ start: "2026-12-04", end: "2026-12-08" }),
  ]);
  await page.goto("/calendar");
  const detail = page.getByRole("dialog", { name: "Wednesday, Dec 9" });
  const sheet = page.getByRole("dialog", { name: "Record period" });
  const overlap = page.getByRole("dialog", { name: "These dates overlap" });
  const recorded = page.getByRole("dialog", { name: "Edit period" });
  const record = detail.getByRole("button", { name: "Record period" });
  const save = sheet.getByRole("button", { name: "Save period" });
  const enterDates = async () => {
    await sheet.getByRole("button", { name: /^First day/ }).tap();
    await sheet.getByRole("button", { name: "Sunday, December 6" }).tap();
    await sheet.getByRole("button", { name: /^Last day/ }).tap();
    await sheet.getByRole("button", { name: "Wednesday, December 9" }).tap();
  };

  await page.getByRole("button", { name: "Wednesday, December 9" }).tap();
  await record.tap();
  await enterDates();
  await focusByKeyboard(save);
  await page.keyboard.press("Enter");
  await expect(overlap).toBeFocused();
  await expectKeyboardInside(overlap);
  await checkPage();
  await page.keyboard.press("Escape");
  await expect(overlap).toBeHidden();
  await expect(record).toBeFocused();

  await record.tap();
  await enterDates();
  await save.tap();
  await overlap.getByRole("button", { name: "Edit December 4 to 8" }).tap();
  await expect(recorded).toBeFocused();
  await recorded.getByRole("button", { name: "Saturday, December 5" }).tap();
  await recorded.getByRole("button", { name: "Save period" }).tap();
  await expect(sheet).toBeFocused();
  await expect(detail.locator("[role=status]")).toHaveText("Saved");
  await expect(
    sheet.getByRole("group", { name: "Period dates" }).getByRole("button"),
  ).toHaveText([/December 6$/, /December 9$/]);
  await save.tap();
  await expect(detail.getByText("Dec 6 to 9", { exact: true })).toBeVisible();
  await expect(detail.getByRole("button", { name: "Done" })).toBeFocused();

  await page.reload();
  await expect(page.getByRole("button", { name: /, period$/ })).toHaveText([
    / 4,/,
    / 5,/,
    / 6,/,
    / 7,/,
    / 8,/,
    / 9,/,
  ]);
});

test("a logged day is still there after day detail closes and after a reload", async ({
  page,
  seed,
  checkPage,
  focusByKeyboard,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.setFixedTime("2026-12-22T12:00:00");
  await seed();
  await page.goto("/calendar");
  const opened = page.getByRole("button", { name: "Saturday, December 5" });
  const detail = page.getByRole("dialog", { name: "Saturday, Dec 5" });
  const chosen = detail.getByRole("button", { pressed: true });
  const logged = ["Medium", "Noticed", "Cramps or pain", "Moderate"];

  await opened.tap();
  await focusByKeyboard(
    detail.getByRole("button", { name: "None", exact: true }),
  );
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  for (const name of logged.slice(1))
    await detail.getByRole("button", { name, exact: true }).tap();
  await expect(detail.getByRole("status")).toHaveText("Saved");
  await expect(chosen).toHaveText(logged);
  await checkPage();
  await detail.getByRole("button", { name: "Done" }).tap();
  await expect(detail).toBeHidden();
  await expect(opened).toHaveAccessibleName(/, spotting, logged$/);
  for (const width of [402, 360]) {
    await page.setViewportSize({ width, height: 874 });
    await expectMarkersInside(opened);
  }
  const reopened = ["Medium", "Noticed", "Cramps or pain Moderate"];
  await opened.tap();
  await expect(chosen).toHaveText(reopened);

  await page.reload();
  await opened.tap();
  await expect(chosen).toHaveText(reopened);
});

test("turning sexual activity on again in Settings brings the hearts back, also after a reload", async ({
  page,
  seed,
  checkPage,
  expectDistinctInGrayscale,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.setFixedTime("2026-12-22T12:00:00");
  await seed(async (account) => [
    await account.setSexualActivityVisibility({ enabled: true }),
    await account.addEncounter({ date: "2026-12-10" }),
    await account.addEncounter({ date: "2026-12-12" }),
    await account.setObservationField({
      date: "2026-12-10",
      field: "spotting",
      value: "spotting-noticed",
    }),
    await account.setObservationField({
      date: "2026-12-17",
      field: "energy",
      value: "low",
    }),
    await account.setSexualActivityVisibility({ enabled: false }),
  ]);
  await page.goto("/calendar");
  const hearts = page.getByRole("button", { name: /, intimacy$/ });
  const key = page.getByRole("region", { name: "Key" });
  const toggle = page.getByRole("switch", { name: "Log sexual activity" });
  await expect(
    page.getByRole("button", { name: "Thursday, December 10, spotting" }),
  ).toBeVisible();
  await expect(hearts).toHaveCount(0);
  await expect(key.getByText("Intimacy")).toHaveCount(0);

  await page.getByRole("link", { name: "Today" }).tap();
  await page.getByRole("link", { name: "Settings" }).tap();
  await expect(toggle).not.toBeChecked();
  await checkPage();
  await toggle.tap();
  await expect(toggle).toBeChecked();
  await checkPage();

  await page.goto("/calendar");
  await page.reload();
  await expect(hearts).toHaveCount(2);
  await expect(key.getByText("Intimacy")).toBeVisible();
  for (const width of [402, 360]) {
    await page.setViewportSize({ width, height: 874 });
    await expectMarkersInside(hearts.first());
    await expectMarkersInside(hearts.last(), 1);
  }
  const drawing = (name: string) =>
    key
      .getByRole("listitem")
      .filter({ hasText: name })
      .locator("[aria-hidden=true]")
      .first();
  await expectDistinctInGrayscale({
    spotting: drawing("Spotting"),
    logged: drawing("Logged"),
    intimacy: drawing("Intimacy"),
  });
});

test("a gap's first day with spotting, another log and a heart keeps every marker inside the day", async ({
  page,
  seed,
}) => {
  await page.clock.setFixedTime("2026-12-22T12:00:00");
  await seed(async (account) => {
    const october = await account.recordPeriodStart({
      start: "2026-10-02",
      end: "2026-10-06",
    });
    const december = await account.recordPeriodStart({
      start: "2026-12-01",
      end: "2026-12-05",
    });
    const spotting = await account.setObservationField({
      date: "2026-11-01",
      field: "spotting",
      value: "spotting-noticed",
    });
    if (
      october.kind !== "committed" ||
      december.kind !== "committed" ||
      spotting.kind !== "committed"
    )
      return [october, december, spotting];
    return [
      await account.setObservationField({
        date: "2026-11-01",
        expectedRevision: spotting.value.observation?.revision,
        field: "energy",
        value: "low",
      }),
      await account.markHistoryGap({
        anchor: {
          kind: "between",
          earlier: october.value.id,
          later: december.value.id,
        },
      }),
      await account.setSexualActivityVisibility({ enabled: true }),
      await account.addEncounter({ date: "2026-11-01" }),
    ];
  });
  await page.goto("/calendar");
  await page.getByRole("button", { name: "Previous month" }).tap();
  const crowded = page.getByRole("button", {
    name: "Sunday, November 1, incomplete history, spotting, logged, intimacy",
  });
  for (const width of [402, 375, 360]) {
    await page.setViewportSize({ width, height: 874 });
    await expectMarkersInside(crowded, 3);
    await expect(crowded.getByText("?", { exact: true })).toBeVisible();
  }
});

test("a logged day opens at the top with its mood, energy and discharge, also after a reload", async ({
  page,
  seed,
  checkPage,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.setFixedTime("2026-12-22T12:00:00");
  await seed();
  await page.goto("/calendar");
  const opened = page.getByRole("button", { name: "Saturday, December 5" });
  const detail = page.getByRole("dialog", { name: "Saturday, Dec 5" });
  const logged = ["Calm", "Sad", "High", "Watery Thin and wet"];
  const expectLoggedAtTop = async () => {
    await expect(detail.getByRole("button", { pressed: true })).toHaveText(
      logged,
    );
    await expect(
      detail.getByRole("heading", { name: "Period" }),
    ).toBeInViewport({ ratio: 1 });
  };

  await opened.tap();
  for (const name of logged)
    await detail.getByRole("button", { name, exact: true }).tap();
  await expect(detail.getByRole("status")).toHaveText("Saved");
  await checkPage();
  await detail.getByRole("button", { name: "Done" }).tap();
  await expect(detail).toBeHidden();
  await opened.tap();
  await expectLoggedAtTop();

  await page.reload();
  await opened.tap();
  await expectLoggedAtTop();
});

test("a choice that storage refuses stays as not saved, and Retry saves it", async ({
  page,
  seed,
  checkPage,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.setFixedTime("2026-12-22T12:00:00");
  await seed();
  await page.goto("/calendar");
  const opened = page.getByRole("button", { name: "Saturday, December 5" });
  const detail = page.getByRole("dialog", { name: "Saturday, Dec 5" });
  const light = detail.getByRole("button", { name: "Light", pressed: true });
  await opened.tap();
  await refuseNextWrite(page);

  await detail.getByRole("button", { name: "Light" }).tap();
  await expect(detail.getByRole("alert")).toContainText("Flow wasn’t saved");
  await expect(detail.getByRole("status")).toContainText("Not saved");
  await expect(light).toHaveText("!Light, not saved");
  await checkPage();
  await detail.getByRole("button", { name: "Retry" }).tap();
  await expect(detail.getByRole("status")).toHaveText("Saved");
  await expect(detail.getByRole("alert")).toBeHidden();

  await page.reload();
  await opened.tap();
  await expect(light).toHaveText("Light");
});

test("a message that appears leaves the last choice of the sheet clear of it", async ({
  page,
  seed,
  checkPage,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.setFixedTime("2026-12-22T12:00:00");
  await seed();
  await page.goto("/calendar");
  await page.getByRole("button", { name: "Saturday, December 5" }).tap();
  const detail = page.getByRole("dialog", { name: "Saturday, Dec 5" });
  const last = detail.getByRole("button", { name: "Not sure" });
  const expectLastClear = async () => {
    await checkPage();
    const isClear = await last.evaluate((choice) => {
      const { left, bottom } = choice.getBoundingClientRect();
      return choice.contains(document.elementFromPoint(left + 20, bottom - 2));
    });
    expect(isClear).toBe(true);
  };
  const status = detail.getByRole("status");

  for (const texture of ["Creamy", "Watery"])
    await detail.getByRole("button", { name: texture }).tap();
  await expect(status).toHaveText("Saved");
  await last.tap();
  await expect(detail.getByRole("button", { name: "Undo" })).toBeVisible();
  await expectLastClear();

  await refuseNextWrite(page);
  await last.tap();
  await expect(detail.getByRole("alert")).toContainText("wasn’t saved");
  await expectLastClear();
});

test("Saving… under the date moves nothing below it", async ({
  page,
  seed,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.setFixedTime("2026-12-22T12:00:00");
  await seed();
  await page.goto("/calendar");
  await page.getByRole("button", { name: "Saturday, December 5" }).tap();
  const detail = page.getByRole("dialog", { name: "Saturday, Dec 5" });
  const tops = () =>
    detail
      .getByRole("heading", { level: 3 })
      .evaluateAll((headings) =>
        headings.map((heading) => heading.getBoundingClientRect().top),
      );
  const light = detail.getByRole("button", { name: "Light" });
  await expect(light).toBeInViewport({ ratio: 0.99 });
  const before = await tops();
  const releaseStorage = await holdStorage(page);
  await light.tap();
  await expect(detail.getByRole("status")).toHaveText("Saving…");
  expect(await tops()).toEqual(before);
  await releaseStorage();
  await expect(detail.getByRole("status")).toHaveText("Saved");
});

test("undo returns the day to its previous answers after a reload", async ({
  page,
  seed,
  focusByKeyboard,
  checkPage,
}) => {
  await page.clock.setFixedTime("2026-12-22T12:00:00");
  await seed();
  await page.goto("/calendar");
  const day = page.getByRole("button", {
    name: /^Saturday, December 5(, logged)?$/,
  });
  const detail = page.getByRole("dialog", { name: "Saturday, Dec 5" });
  const light = detail.getByRole("button", { name: "Light" });
  const headache = detail.getByRole("button", { name: "Headache" });
  const severeHeadache = detail.getByRole("button", {
    name: "Headache Severe",
  });
  const undo = detail.getByRole("button", { name: "Undo" });

  const expectLogged = async () => {
    for (const answer of [light, severeHeadache])
      await expect(answer).toHaveAttribute("aria-pressed", "true");
    await expect(undo).toBeHidden();
  };

  await day.tap();
  await light.tap();
  await headache.tap();
  await detail.getByRole("button", { name: "Severe" }).tap();
  await expect(detail.getByRole("status")).toHaveText("Saved");
  await detail.getByRole("button", { name: "Remove Headache" }).tap();
  await expect(
    detail.getByText("Headache removed", { exact: true }),
  ).toBeVisible();
  await checkPage();
  await focusByKeyboard(undo);
  await page.keyboard.press("Enter");
  await expect(detail.getByRole("status")).toHaveText("Undone");
  await expectLogged();

  await page.reload();
  await day.tap();
  await expectLogged();
});

const phones = [
  { width: 360, height: 800 },
  { width: 402, height: 874 },
];

test("the month and both controls share a line, days stay 44 px wide and the key has two columns on narrow phones", async ({
  page,
  seed,
}) => {
  await page.clock.setFixedTime("2026-09-22T12:00:00");
  await seed();
  await page.goto("/calendar");
  for (const { month, turns } of [
    { month: "September 2026", turns: 0 },
    { month: "December 2026", turns: 3 },
  ]) {
    for (let turn = 0; turn < turns; turn += 1)
      await page.getByRole("button", { name: "Next month" }).tap();
    await expect(page.getByRole("heading", { name: month })).toBeVisible();
    for (const phone of phones) {
      await page.setViewportSize(phone);
      const shown = await measureCalendar(page);
      expect(shown.headingLines).toBe("one");
      expect(shown.previous.left).toBeGreaterThanOrEqual(shown.heading.right);
      expect(shown.previous.top).toBeLessThan(shown.heading.bottom);
      expect(shown.next.top).toBe(shown.previous.top);
      expect(shown.next.right).toBeLessThanOrEqual(shown.width);
      expect(shown.narrowestDay).toBeGreaterThanOrEqual(44);
      expect(shown.keyColumns).toBe(2);
      expect(shown.keyFontSize).toBe("16px");
      expect(shown.clipped).toEqual([]);
      expect(shown.pageOverflow).toBe(0);
    }
  }
});

test("with text at 150% both month controls move below the month and the key has one column", async ({
  page,
  seed,
}) => {
  await page.clock.setFixedTime("2026-09-22T12:00:00");
  await seed();
  await page.goto("/calendar");
  await expect(
    page.getByRole("heading", { name: "September 2026" }),
  ).toBeVisible();
  await page.evaluate(() => {
    document.documentElement.style.setProperty("font-size", "150%");
  });
  for (const phone of phones) {
    await page.setViewportSize(phone);
    const shown = await measureCalendar(page);
    expect(shown.previous.top).toBeGreaterThanOrEqual(shown.heading.bottom);
    expect(shown.next.top).toBe(shown.previous.top);
    expect(shown.next.left).toBeGreaterThanOrEqual(shown.previous.right);
    expect(shown.next.right).toBeLessThanOrEqual(shown.width);
    expect(shown.firstDay.top).toBeGreaterThanOrEqual(shown.next.bottom);
    expect(shown.narrowestDay).toBeGreaterThanOrEqual(44);
    expect(shown.keyColumns).toBe(1);
    expect(shown.clipped).toEqual([]);
    expect(shown.pageOverflow).toBe(0);
  }
});

test("with text at 150% Flow and Symptoms take two tiles per row and Discharge one, Spotting goes under its name and the severity pointer hides", async ({
  page,
  seed,
}) => {
  await page.clock.setFixedTime("2026-12-22T12:00:00");
  await seed();
  await page.goto("/calendar");
  await page.getByRole("button", { name: "Saturday, December 5" }).tap();
  const detail = page.getByRole("dialog", { name: "Saturday, Dec 5" });
  await detail.getByRole("button", { name: "Headache" }).tap();
  const line = detail.getByRole("group", { name: "Headache, intensity" });
  await expect(line).toBeVisible();

  const measure = () =>
    detail.evaluate((sheet) => {
      const group = (name: string) => {
        const found = sheet.querySelector(`[role=group][aria-label="${name}"]`);
        if (!found) throw new Error(`no ${name} group`);
        return found;
      };
      const columns = (name: string) =>
        new Set(
          [...group(name).children].map(
            (tile) => tile.getBoundingClientRect().left,
          ),
        ).size;
      const spotting = group("Spotting");
      const name = document.createRange();
      name.selectNodeContents(spotting.parentElement?.firstChild ?? spotting);
      const pointer = group("Headache, intensity").parentElement?.querySelector(
        ":scope > svg",
      );
      if (!pointer) throw new Error("no severity pointer");
      return {
        columns: [columns("Flow"), columns("Symptoms"), columns("Discharge")],
        isSpottingUnderName:
          spotting.getBoundingClientRect().top >=
          name.getBoundingClientRect().bottom,
        isPointerShown: getComputedStyle(pointer).display !== "none",
        overflowing: [
          "Flow",
          "Spotting",
          "Symptoms",
          "Headache, intensity",
          "Mood",
          "Energy",
          "Discharge",
          "Discharge, no texture",
        ].filter((name) => {
          const section = group(name).closest("section");
          if (!section) throw new Error(`no ${name} card`);
          const edge =
            section.getBoundingClientRect().right -
            parseFloat(getComputedStyle(section).paddingRight);
          return [...group(name).querySelectorAll("*")].some(
            (part) => part.getBoundingClientRect().right > edge + 0.5,
          );
        }),
      };
    });

  expect(await measure()).toEqual({
    columns: [4, 4, 2],
    isSpottingUnderName: false,
    isPointerShown: true,
    overflowing: [],
  });
  await page.evaluate(() => {
    document.documentElement.style.setProperty("font-size", "150%");
  });
  for (const phone of phones) {
    await page.setViewportSize(phone);
    expect(await measure()).toEqual({
      columns: [2, 2, 1],
      isSpottingUnderName: true,
      isPointerShown: false,
      overflowing: [],
    });
  }
});

async function openDischarge(page: Page) {
  await page.getByRole("button", { name: "Saturday, December 5" }).tap();
  return page.getByRole("region", { name: "Discharge", exact: true });
}

test("the discharge textures show four photos that the app serves itself", async ({
  page,
  seed,
  baseURL,
}) => {
  await page.clock.setFixedTime("2026-12-22T12:00:00");
  await seed();
  await page.goto("/calendar");
  const photos = (await openDischarge(page)).locator("img");
  await expect(photos).toHaveCount(4);

  const shown = await photos.evaluateAll((images) =>
    Promise.all(
      images.map(async (image) => {
        const photo = image as HTMLImageElement;
        await photo.decode();
        const { width, height } = photo.getBoundingClientRect();
        return { url: photo.currentSrc, size: [width, height] };
      }),
    ),
  );
  expect(new Set(shown.map(({ url }) => url)).size).toBe(4);
  expect(shown).toEqual(
    shown.map(({ url }) => ({
      url: new URL(new URL(url).pathname, baseURL).href,
      size: [40, 40],
    })),
  );
});

test("a chosen discharge photo differs from the same photo when not chosen in grayscale", async ({
  page,
  seed,
  expectDistinctInGrayscale,
}) => {
  await page.clock.setFixedTime("2026-12-22T12:00:00");
  await seed();
  await page.goto("/calendar");
  const card = await openDischarge(page);
  const creamy = card.getByRole("button", {
    name: "Creamy Smooth, like lotion",
  });
  await creamy.tap();
  await expect(creamy).toHaveAttribute("aria-pressed", "true");
  await creamy.evaluate((chosen) => {
    const other = chosen.cloneNode(true) as Element;
    other.removeAttribute("data-pressed");
    other.setAttribute("aria-pressed", "false");
    chosen.nextElementSibling?.replaceWith(other);
  });

  await expectDistinctInGrayscale({
    chosen: creamy.and(page.locator("[aria-pressed=true]")),
    other: creamy.and(page.locator("[aria-pressed=false]")),
  });
});

test("None noticed with its check or its ! fits its segment at 360 px with 150% text", async ({
  page,
  seed,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.clock.setFixedTime("2026-12-22T12:00:00");
  await seed();
  await page.goto("/calendar");
  await page.evaluate(() => {
    document.documentElement.style.setProperty("font-size", "150%");
  });
  const card = await openDischarge(page);
  const chosen = card.getByRole("button", { name: "None noticed" });
  const measure = () =>
    chosen.evaluate((segment) => {
      const pill = segment.firstElementChild;
      const mark = pill?.firstElementChild;
      const label = [...(pill?.childNodes ?? [])].find(
        (node) => node instanceof Text,
      );
      if (!pill || !mark || !label) throw new Error("no mark or label");
      const text = document.createRange();
      text.selectNodeContents(label);
      const bounds = pill.getBoundingClientRect();
      return {
        mark: mark.textContent,
        lines: text.getClientRects().length,
        isInside:
          mark.getBoundingClientRect().left >= bounds.left &&
          text.getBoundingClientRect().right <= bounds.right,
      };
    });

  const restore = await page.evaluateHandle(() => {
    // eslint-disable-next-line @typescript-eslint/unbound-method -- put back unchanged below
    const { put } = IDBObjectStore.prototype;
    IDBObjectStore.prototype.put = () => {
      throw new DOMException("Full", "QuotaExceededError");
    };
    return () => {
      IDBObjectStore.prototype.put = put;
    };
  });
  await chosen.tap();
  await expect(chosen).toHaveAccessibleName(/not saved$/);
  expect(await measure()).toEqual({ mark: "!", lines: 1, isInside: true });

  await restore.evaluate((putBack) => {
    putBack();
  });
  await page.getByRole("button", { name: "Retry" }).tap();
  await expect(chosen).toHaveAccessibleName("None noticed");
  expect(await measure()).toEqual({ mark: "", lines: 1, isInside: true });
});

test("a time marked as incomplete and then unmarked stays so after each reload", async ({
  page,
  seed,
  checkPage,
  expectKeyboardInside,
  swipeDown,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.setFixedTime("2026-12-22T12:00:00");
  await seed(async (account) => [
    await account.recordPeriodStart({ start: "2026-10-02", end: "2026-10-06" }),
    await account.recordPeriodStart({ start: "2026-12-01", end: "2026-12-05" }),
  ]);
  const detail = page.getByRole("dialog", { name: "Saturday, Nov 14" });
  const ask = detail.getByRole("button", { name: "Don’t remember the dates?" });
  const remove = detail.getByRole("button", { name: "Remove mark" });
  const question = page.getByRole("dialog", {
    name: "Don’t remember the dates?",
  });
  const removal = page.getByRole("dialog", { name: "Remove this mark?" });
  const openDay = async () => {
    await page.getByRole("button", { name: "Previous month" }).tap();
    await page.getByRole("button", { name: /^Saturday, November 14/ }).tap();
  };

  await page.goto("/calendar");
  await openDay();
  await ask.tap();
  await expect(question).toBeVisible();
  await expectKeyboardInside(question);
  await checkPage();
  await question.getByRole("button", { name: "Mark as incomplete" }).tap();
  await expect(question).toBeHidden();
  await expect(detail.getByText("Oct 7 to Nov 30")).toBeVisible();
  await expect(detail.getByRole("button", { name: "Done" })).toBeFocused();
  await checkPage();

  await page.reload();
  await openDay();
  await expect(detail.getByText("Oct 7 to Nov 30")).toBeVisible();
  await remove.tap();
  await expect(removal).toBeVisible();
  await swipeDown(removal);
  await expect(removal).toBeHidden();
  await expect(remove).toBeFocused();
  await remove.tap();
  await expect(removal).toContainText(
    "Bloom will treat October 7 to November 30 as complete again.",
  );
  await checkPage();
  await removal.getByRole("button", { name: "Remove mark" }).tap();
  await expect(removal).toBeHidden();
  await expect(ask).toBeVisible();

  await page.reload();
  await openDay();
  await expect(ask).toBeVisible();
  await expect(remove).toHaveCount(0);
});

test("the split question with a failed save fits above Safari's toolbar without scrolling", async ({
  page,
  seed,
  checkPage,
}) => {
  await page.setViewportSize({ width: 402, height: 724 });
  await page.clock.setFixedTime("2026-12-22T12:00:00");
  await seed(async (account) => {
    const october = await account.recordPeriodStart({
      start: "2026-10-02",
      end: "2026-10-06",
    });
    const december = await account.recordPeriodStart({
      start: "2026-12-01",
      end: "2026-12-05",
    });
    if (october.kind !== "committed" || december.kind !== "committed")
      return [october, december];
    return [
      october,
      december,
      await account.markHistoryGap({
        anchor: {
          kind: "between",
          earlier: october.value.id,
          later: december.value.id,
        },
      }),
    ];
  });
  await page.goto("/calendar");
  await page.getByRole("button", { name: "Previous month" }).tap();
  await page.getByRole("button", { name: /^Saturday, November 14/ }).tap();
  await page.getByRole("button", { name: "Record period" }).tap();
  const dates = page.getByRole("dialog", { name: "Record period" });
  await dates.getByRole("button", { name: "Save period" }).tap();
  const question = page.getByRole("dialog", {
    name: "Is your history still incomplete?",
  });
  await question
    .getByRole("group", { name: "October 7 to November 13" })
    .getByRole("button", { name: "Still incomplete" })
    .tap();
  await question
    .getByRole("group", { name: "November 15 to 30" })
    .getByRole("button", { name: "Complete", exact: true })
    .tap();
  await page.evaluate(() => {
    IDBObjectStore.prototype.add = () => {
      throw new DOMException("refused by the test", "QuotaExceededError");
    };
  });
  await question.getByRole("button", { name: "Save period" }).tap();
  await expect(question.getByRole("alert")).toContainText("Not saved");
  await expect(question.getByRole("button", { name: "Cancel" })).toBeInViewport(
    { ratio: 1 },
  );
  const scrolls = await question.evaluate((sheet) =>
    Array.from(sheet.querySelectorAll<HTMLElement>("*")).some(
      (element) =>
        getComputedStyle(element).overflowY === "auto" &&
        element.scrollHeight > element.clientHeight,
    ),
  );
  expect(scrolls).toBe(false);
  await checkPage();
});
