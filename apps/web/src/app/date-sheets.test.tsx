import { day, localClock } from "@bloom/domain/test-support/calendar-dates";
import { screen } from "@testing-library/react";
import { expect, onTestFinished, test, vi } from "vitest";
import { quotaExceeded } from "../local/test-support/account-stores";
import {
  openTestAccount,
  recordPeriodForTest,
} from "../local/test-support/fake-indexeddb";
import { renderComponent } from "../test-support/render-component.ts";
import { PeriodDateForm } from "./period-date-form.tsx";
import { RecordPeriodForm } from "./record-period-form.tsx";

type PeriodDates = readonly [start: string, end?: string];

async function openAccount(today: string, periods: readonly PeriodDates[]) {
  const device = { failing: false };
  const { account, close } = await openTestAccount({
    clock: localClock(day(today), "12:00", "UTC"),
    probes: {
      beforeCommit: () => {
        if (device.failing) quotaExceeded();
      },
    },
  });
  onTestFinished(close);
  for (const period of periods) await recordPeriodForTest(account, period);
  const read = await account.readPeriods();
  if (read.kind !== "read") throw new Error(read.kind);
  return { account, device, recorded: read.value };
}

function withTaps(rendered: ReturnType<typeof renderComponent>) {
  const tap = async (...names: (string | RegExp)[]) => {
    for (const name of names)
      await rendered.user.click(screen.getByRole("button", { name }));
  };
  return { ...rendered, tap };
}

async function addLastDay(today: string, periods: readonly PeriodDates[]) {
  const { account, device, recorded } = await openAccount(today, periods);
  const ending = recorded.find(({ end }) => !end);
  if (!ending) throw new Error("no period without a last day");
  const rendered = renderComponent(
    <PeriodDateForm
      account={account}
      isSavingRef={{ current: false }}
      periods={recorded}
      ending={ending}
      onSaved={vi.fn()}
      onCancel={vi.fn()}
    />,
  );
  return { ...withTaps(rendered), device };
}

async function recordPeriod(today: string, start: string, end: string) {
  const { account } = await openAccount(today, []);
  return withTaps(
    renderComponent(
      <RecordPeriodForm
        account={account}
        isSavingRef={{ current: false }}
        entry={{
          dates: { start: day(start), end: day(end) },
          hasChosenLastDay: true,
        }}
        usualDays={undefined}
        opensOn="start"
        onSaved={vi.fn()}
        onSplit={vi.fn()}
        onCancel={vi.fn()}
      />,
    ),
  );
}

function strips(kind: "chosen" | "recorded") {
  const all = document.querySelectorAll<HTMLElement>(`[data-strip="${kind}"]`);
  return Array.from(all, (strip) => {
    const first = Number(
      strip.closest("button")?.textContent.match(/\d+/)?.[0],
    );
    const last = first + parseFloat(strip.style.width) / 100 - 1;
    const open = strip.classList.contains("rounded-l-none") ? " " : "(";
    const close = strip.classList.contains("rounded-r-none") ? " " : ")";
    return `${open}${String(first)}-${String(last)}${close}`;
  });
}

const markedAlone = () =>
  Array.from(document.querySelectorAll('[data-mark="other"]'), (mark) =>
    mark.closest("button")?.getAttribute("aria-label"),
  );

test("the band is open on both sides of a week or month break, and round at the first and last day", async () => {
  const { tap, expectAccessible } = await recordPeriod(
    "2027-01-04",
    "2026-12-26",
    "2027-01-04",
  );

  expect(strips("chosen")).toEqual(["(26-27 ", " 28-31 "]);
  await expectAccessible();

  await tap("Next month");
  expect(strips("chosen")).toEqual([" 1-3 ", " 4-4)"]);
});

test("a refused first day removes the band and leaves the last day marked", async () => {
  const { tap, expectAccessible } = await recordPeriod(
    "2026-12-31",
    "2027-01-02",
    "2027-01-04",
  );
  expect(strips("chosen")).toEqual(["(2-3 ", " 4-4)"]);

  await tap("Save period");
  await screen.findByRole("alert");

  expect(strips("chosen")).toEqual([]);
  expect(markedAlone()).toEqual(["Monday, January 4, last day"]);
  await expectAccessible();
});

test("a refused last day removes the band and leaves the first day marked", async () => {
  const { tap, expectAccessible } = await addLastDay("2026-12-23", [
    ["2026-12-19"],
  ]);
  await tap("Next month", "Thursday, January 7");
  expect(strips("chosen")).toEqual([" 1-3 ", " 4-7)"]);

  await tap("Save last day");
  await screen.findByRole("alert");

  expect(strips("chosen")).toEqual([]);
  await tap("Previous month");
  expect(markedAlone()).toEqual(["Saturday, December 19, first day"]);
  await expectAccessible();
});

test("a failed save keeps the band", async () => {
  const { tap, device, expectAccessible } = await addLastDay("2026-12-23", [
    ["2026-12-19"],
  ]);
  await tap("Tuesday, December 22");
  device.failing = true;

  await tap("Save last day");
  await screen.findByRole("alert");

  expect(strips("chosen")).toEqual(["(19-20 ", " 21-22)"]);
  expect(markedAlone()).toEqual([]);
  await expectAccessible();
});

test("another period in the month is a recorded strip, apart from the band, and the first day is named", async () => {
  const { expectAccessible } = await addLastDay("2027-01-31", [
    ["2027-01-02", "2027-01-05"],
    ["2027-01-27"],
  ]);

  expect(strips("recorded")).toEqual(["(2-3 ", " 4-5)"]);
  expect(strips("chosen")).toEqual(["(27-31)"]);
  expect(
    screen.getByRole("button", { name: "Wednesday, January 27, first day" }),
  ).toBeDefined();
  expect(
    screen.getByRole("button", { name: "Saturday, January 2, period" }),
  ).toBeDefined();
  await expectAccessible();
});
