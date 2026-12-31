import * as fc from "fast-check";
import { describe, expect, expectTypeOf, test } from "vitest";
import {
  addDays,
  summarizeCycles,
  summarizePeriodDurations,
  summarizeSymptoms,
  symptoms,
} from "./index";
import type { CalendarDate, IncompleteHistoryGap, Period } from "./index";
import { day } from "./test-support/calendar-dates";
import { dailyObservations } from "./test-support/logging-records";
import { gappedHistories } from "./test-support/periods";

function expectedFigures(days: readonly number[]) {
  const total = days.reduce((sum, value) => sum + value, 0);
  return {
    count: days.length,
    range:
      days.length === 0
        ? undefined
        : { shortest: Math.min(...days), longest: Math.max(...days) },
    average: days.length < 3 ? undefined : Math.round(total / days.length),
  };
}

const startsEvery = (...starts: string[]) =>
  starts.map((start, index) => ({
    id: `p${String(index)}`,
    start: day(start),
  }));

describe("cycle summary", () => {
  test("uses exactly the intervals without a gap and excludes exactly those with one", async () => {
    await fc.assert(
      fc.property(
        gappedHistories(),
        ({ ordered, periods, gaps, gappedIntervals }) => {
          const intervals = ordered.slice(1).map((later, index) => ({
            from: ordered[index]?.start,
            to: later.start,
            days: later.at.startOffset - (ordered[index]?.at.startOffset ?? 0),
          }));
          const values = intervals.filter(
            (_, index) => !gappedIntervals.has(index),
          );
          const marked = new Set(gaps.map(({ anchor }) => anchor.kind));
          const reason = "incomplete-history";
          const excluded = [
            ...(marked.has("before-earliest")
              ? [{ reason, to: ordered[0]?.start }]
              : []),
            ...intervals
              .filter((_, index) => gappedIntervals.has(index))
              .map(({ from, to }) => ({ reason, from, to })),
            ...(marked.has("after-latest")
              ? [{ reason, from: ordered.at(-1)?.start }]
              : []),
          ];
          expect(summarizeCycles(periods, gaps)).toEqual({
            values,
            ...expectedFigures(values.map(({ days }) => days)),
            excluded,
          });
        },
      ),
    );
  });

  test("averages from 3 cycles, rounded to the nearest whole day", () => {
    const starts = ["2024-01-01", "2024-01-29", "2024-02-27"];
    expect(summarizeCycles(startsEvery(...starts), [])).toEqual({
      values: [
        { from: "2024-01-01", to: "2024-01-29", days: 28 },
        { from: "2024-01-29", to: "2024-02-27", days: 29 },
      ],
      count: 2,
      range: { shortest: 28, longest: 29 },
      excluded: [],
    });
    expect(
      summarizeCycles(startsEvery(...starts, "2024-03-27"), []),
    ).toMatchObject({ count: 3, average: 29 });
  });

  test("excludes the current cycle only when a gap is marked after the latest start", () => {
    const periods = startsEvery("2024-01-01", "2024-01-29");
    expect(summarizeCycles(periods, []).excluded).toEqual([]);
    expect(
      summarizeCycles(periods, [
        { anchor: { kind: "after-latest", latest: "p1" } },
      ]).excluded,
    ).toEqual([{ reason: "incomplete-history", from: "2024-01-29" }]);
  });

  test("takes only period starts and gaps", () => {
    expectTypeOf(summarizeCycles).parameters.toEqualTypeOf<
      [
        periods: readonly {
          readonly id: string;
          readonly start: CalendarDate;
        }[],
        gaps: readonly IncompleteHistoryGap[],
      ]
    >();
  });
});

describe("period duration summary", () => {
  test("holds every period exactly once, as a value only when its last day is before today", async () => {
    await fc.assert(
      fc.property(
        gappedHistories(),
        fc.integer({ min: 0, max: 400 }),
        ({ ordered, periods }, todayOffset) => {
          const today = addDays(day("2024-01-01"), todayOffset);
          const values = ordered.flatMap(({ start, end, at }) =>
            at.endOffset !== undefined && at.endOffset < todayOffset
              ? [{ start, end, days: at.endOffset - at.startOffset + 1 }]
              : [],
          );
          const excluded = ordered.flatMap(({ start, end, at }) => {
            if (at.endOffset === undefined)
              return [{ reason: "unknown-end", start }];
            return at.endOffset < todayOffset
              ? []
              : [{ reason: "end-not-passed", start, end }];
          });
          expect(values.length + excluded.length).toBe(periods.length);
          expect(summarizePeriodDurations(periods, today)).toEqual({
            values,
            ...expectedFigures(values.map(({ days }) => days)),
            excluded,
          });
        },
      ),
    );
  });

  test.each([
    { ends: "tomorrow", today: "2025-01-03", counts: false },
    { ends: "today", today: "2025-01-04", counts: false },
    { ends: "yesterday", today: "2025-01-05", counts: true },
  ])("a period that ends $ends counts: $counts", ({ today, counts }) => {
    const period = { start: day("2024-12-31"), end: day("2025-01-04") };
    expect(summarizePeriodDurations([period], day(today))).toEqual(
      counts
        ? {
            values: [{ ...period, days: 5 }],
            count: 1,
            range: { shortest: 5, longest: 5 },
            excluded: [],
          }
        : {
            values: [],
            count: 0,
            excluded: [{ reason: "end-not-passed", ...period }],
          },
    );
  });

  test("averages from 3 known durations, however many cycles there are", () => {
    const today = day("2024-05-01");
    const periods = [
      { start: day("2024-01-01"), end: day("2024-01-04") },
      { start: day("2024-01-29"), end: day("2024-02-02") },
      { start: day("2024-02-26") },
      { start: day("2024-03-25") },
    ];
    expect(summarizePeriodDurations(periods, today)).toEqual({
      values: [
        { start: "2024-01-01", end: "2024-01-04", days: 4 },
        { start: "2024-01-29", end: "2024-02-02", days: 5 },
      ],
      count: 2,
      range: { shortest: 4, longest: 5 },
      excluded: [
        { reason: "unknown-end", start: "2024-02-26" },
        { reason: "unknown-end", start: "2024-03-25" },
      ],
    });
    expect(
      summarizePeriodDurations(
        [...periods, { start: day("2024-04-22"), end: day("2024-04-26") }],
        today,
      ),
    ).toMatchObject({ count: 3, average: 5 });
  });

  test("takes only periods and today", () => {
    expectTypeOf(summarizePeriodDurations).parameters.toEqualTypeOf<
      [periods: readonly Period[], today: CalendarDate]
    >();
  });
});

describe("symptom summary", () => {
  test("lists exactly the dates each symptom was recorded present, with or without an intensity", async () => {
    await fc.assert(
      fc.property(
        fc.uniqueArray(dailyObservations(), {
          selector: ({ date }) => date,
          maxLength: 12,
        }),
        (observations) => {
          const expected = symptoms.flatMap((symptom) => {
            const dates = observations
              .filter((observation) => symptom in (observation.symptoms ?? {}))
              .map(({ date }) => date)
              .sort();
            return dates.length === 0
              ? []
              : [{ symptom, dates, count: dates.length }];
          });
          expect(summarizeSymptoms(observations)).toEqual(expected);
        },
      ),
    );
  });

  test("counts the days of lower back pain and leg pain apart from cramps or pain", () => {
    expect(
      summarizeSymptoms([
        {
          date: day("2024-01-02"),
          symptoms: { "lower-back-pain": "mild", "leg-pain": "unspecified" },
        },
        {
          date: day("2024-01-01"),
          symptoms: { "cramps-pain": "severe", "lower-back-pain": "severe" },
        },
      ]),
    ).toEqual([
      { symptom: "cramps-pain", dates: ["2024-01-01"], count: 1 },
      {
        symptom: "lower-back-pain",
        dates: ["2024-01-01", "2024-01-02"],
        count: 2,
      },
      { symptom: "leg-pain", dates: ["2024-01-02"], count: 1 },
    ]);
  });

  test("leaves out a symptom that was never recorded", () => {
    expect(
      summarizeSymptoms([
        { date: day("2024-01-02"), symptoms: { headache: "unspecified" } },
        { date: day("2024-01-01"), symptoms: { headache: "mild" } },
        { date: day("2024-01-03"), flow: "light" },
      ]),
    ).toEqual([
      {
        symptom: "headache",
        dates: ["2024-01-01", "2024-01-02"],
        count: 2,
      },
    ]);
  });
});
