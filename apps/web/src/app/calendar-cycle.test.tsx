import type { PredictionPolicies } from "@bloom/domain";
import { addDays } from "@bloom/domain";
import { day, localClock } from "@bloom/domain/test-support/calendar-dates";
import {
  expectedPeriodPolicies,
  unavailablePolicies,
} from "@bloom/domain/test-support/prediction-policies";
import { screen } from "@testing-library/react";
import { expect, onTestFinished, test } from "vitest";
import {
  openTestAccount,
  type PeriodDates,
  recordPeriodForTest,
} from "../local/test-support/fake-indexeddb";
import {
  cardText,
  eggDays,
  named,
  renderCalendarTab,
  stripsOf,
} from "../test-support/calendar-screen.tsx";
import {
  forbiddenWording,
  renderedTexts,
} from "../test-support/forbidden-wording.ts";

async function openCalendar({
  today,
  policies,
  periods,
}: {
  readonly today: string;
  readonly policies: PredictionPolicies;
  readonly periods: readonly PeriodDates[];
}) {
  const { account, close } = await openTestAccount({
    clock: localClock(today, "12:00", "UTC"),
    policies,
  });
  onTestFinished(close);
  for (const period of periods) await recordPeriodForTest(account, period);
  return renderCalendarTab(account);
}

const basis = { kind: "starting-cycle", cycleLength: 28 } as const;
const none = unavailablePolicies("output-not-enabled");

function cycles(
  ovulation: string,
  cycleLength = 28,
  expected: PredictionPolicies["expectedPeriod"] = none.expectedPeriod,
): PredictionPolicies {
  const of = <Value,>(value: (ovulation: ReturnType<typeof day>) => Value) =>
    [
      value(day(ovulation)),
      value(addDays(day(ovulation), cycleLength)),
      value(addDays(day(ovulation), cycleLength * 2)),
    ] as const;
  return {
    ...none,
    expectedPeriod: expected,
    estimatedOvulationDate: {
      ...none.estimatedOvulationDate,
      evaluate: () => ({
        kind: "available",
        estimate: of((date) => date),
        basis,
      }),
    },
    fertileWindowEstimate: {
      ...none.fertileWindowEstimate,
      evaluate: () => ({
        kind: "available",
        estimate: of((last) => ({ first: addDays(last, -5), last })),
        basis,
      }),
    },
  };
}

const expecting = (start: string, end: string) =>
  expectedPeriodPolicies({ start: day(start), end: day(end) }, basis)
    .expectedPeriod;

const marks = () => ({
  band: stripsOf("fertile"),
  egg: eggDays("behind"),
  smallEgg: eggDays("below"),
});

const both = ["Estimated", ["Ovulation", "Fertile window"]];

test("each of the next 3 cycles has one ovulation day and a band that ends on it, across a year change, in words too", async () => {
  const { marksSheet, tap, expectAccessible } = await openCalendar({
    today: "2026-12-12",
    policies: cycles("2026-12-15", 21),
    periods: [],
  });

  expect(marks()).toEqual({
    band: ["(10-13 ", " 14-15)", "(31-31 "],
    egg: [15],
    smallEgg: [],
  });
  expect(named("estimated ovulation")).toEqual([
    "Tuesday, December 15, estimated ovulation",
  ]);
  expect(named("estimated fertile window")).toHaveLength(6);
  expect(await marksSheet()).toEqual([both]);
  await tap("Sunday, December 13, estimated fertile window");
  expect(cardText()).toBe(
    "Sunday, Dec 13Estimated fertile windowYou can log this day from December 13.",
  );
  await tap("Tuesday, December 15, estimated ovulation");
  expect(cardText()).toBe(
    "Tuesday, Dec 15Estimated ovulationYou can log this day from December 15.",
  );
  expect(forbiddenWording(renderedTexts(document.body))).toEqual([]);
  await expectAccessible();

  await tap("Next month");
  expect(marks()).toEqual({
    band: [" 1-3 ", " 4-5)", "(21-24 ", " 25-26)"],
    egg: [5, 26],
    smallEgg: [],
  });
  await tap("Next month");
  expect(marks()).toEqual({ band: [], egg: [], smallEgg: [] });
  expect(screen.queryByText("What do the marks mean?")).toBeNull();
});

test.each([
  {
    today: "2026-12-15",
    shows: { band: ["(10-13 ", " 14-15)"], egg: [15], smallEgg: [] },
    card: "Nothing logged todayLog todayEstimated ovulation",
  },
  {
    today: "2026-12-16",
    shows: { band: [], egg: [], smallEgg: [] },
    card: "Nothing logged todayLog today",
  },
])(
  "both marks show on the ovulation day and go the day after: $today",
  async ({ today, shows, card }) => {
    await openCalendar({
      today,
      policies: cycles("2026-12-15"),
      periods: [],
    });

    expect(marks()).toEqual(shows);
    expect(cardText()).toBe(card);
  },
);

test("on a recorded period day the egg stands below the number, and no band or fertile window is named", async () => {
  const { marksSheet, tap } = await openCalendar({
    today: "2026-12-12",
    policies: cycles("2026-12-13"),
    periods: [["2026-12-03", "2026-12-13"]],
  });

  expect(marks()).toEqual({ band: [], egg: [], smallEgg: [13] });
  expect(named("fertile")).toEqual([]);
  expect(await marksSheet()).toEqual([
    ["Recorded", ["Period", "Days ahead"]],
    ["Estimated", ["Ovulation"]],
  ]);
  await tap("Sunday, December 13, period, ahead, estimated ovulation");
  expect(cardText()).toBe(
    "Sunday, Dec 13EditPeriodDec 3 to 13Estimated ovulationYou can log this day from December 13.",
  );
});

test("on an expected period day the strip stays and the band starts after it", async () => {
  const { tap } = await openCalendar({
    today: "2026-12-22",
    policies: cycles("2027-01-06", 28, expecting("2026-12-27", "2027-01-02")),
    periods: [],
  });

  expect(stripsOf("fertile")).toEqual([]);
  await tap("Next month");
  expect(stripsOf("fertile")).toEqual(["(3-3 ", " 4-6)", "(31-31 "]);
  expect(named("fertile")).toEqual([
    "Sunday, January 3, estimated fertile window",
    "Monday, January 4, estimated fertile window",
    "Tuesday, January 5, estimated fertile window",
    "Sunday, January 31, estimated fertile window",
  ]);
  await tap("Saturday, January 2, expected period");
  await screen.findByRole("heading", { level: 2 });
  expect(cardText()).not.toContain("fertile");
});

test("an expected period on the ovulation day keeps the small egg and names ovulation before it", async () => {
  const { tap } = await openCalendar({
    today: "2026-12-22",
    policies: cycles("2026-12-28", 28, expecting("2026-12-27", "2026-12-31")),
    periods: [],
  });

  expect(marks()).toEqual({
    band: ["(23-26)"],
    egg: [],
    smallEgg: [28],
  });
  await tap("Monday, December 28, expected period, estimated ovulation");
  expect(cardText()).toBe(
    "Monday, Dec 28Estimated ovulationExpected periodDec 27 to 31You can log this day from December 28.",
  );
});

test("a fertile window that is not available leaves no trace beside the ovulation day", async () => {
  const { marksSheet } = await openCalendar({
    today: "2026-12-12",
    policies: {
      ...cycles("2026-12-15"),
      fertileWindowEstimate: none.fertileWindowEstimate,
    },
    periods: [],
  });

  expect(marks()).toEqual({ band: [], egg: [15], smallEgg: [] });
  expect(named("fertile")).toEqual([]);
  expect(await marksSheet()).toEqual([["Estimated", ["Ovulation"]]]);
});
