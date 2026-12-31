import {
  addDays,
  type CalendarDate,
  formatCalendarDate,
  type Symptom,
} from "@bloom/domain";
import { dateRange, monthDay } from "../../src/app/dates.ts";
import { date } from "../fixtures.ts";

export const today = date("2026-12-22");

export interface RecordedPeriod {
  readonly start: CalendarDate;
  readonly end: CalendarDate | undefined;
  readonly days: number | undefined;
  readonly before: "first" | "gap" | number;
}

interface Step {
  readonly after: number;
  readonly days?: number;
  readonly isAfterGap?: boolean;
}

function recorded(first: string, steps: readonly Step[]): RecordedPeriod[] {
  let start = date(first);
  return steps
    .map(({ after, days, isAfterGap }, index): RecordedPeriod => {
      start = addDays(start, after);
      const interval = isAfterGap ? "gap" : after;
      return {
        start,
        end: days === undefined ? undefined : addDays(start, days - 1),
        days,
        before: index === 0 ? "first" : interval,
      };
    })
    .reverse();
}

const sinceJune: readonly Step[] = [
  { after: 27, days: 5 },
  { after: 30, days: 4 },
  { after: 26, days: 6 },
  { after: 32, days: 5, isAfterGap: true },
  { after: 33, days: 5 },
  { after: 29, days: 5 },
];

export const shortHistory = recorded("2026-06-14", [
  { after: 0 },
  ...sinceJune,
]);

const twoYears = [
  [0, 5],
  [28, 5],
  [31, 4],
  [27, 5],
  [29, 6],
  [30, 5],
  [28, 5],
  [26, 4],
  [32, 5],
  [29, 5],
  [27, 6],
  [30, 5],
  [28, 4],
  [29, 5],
  [31, 5],
  [28, 5],
  [27, 4],
  [30, 5],
] as const;

export const longHistory = recorded("2025-01-02", [
  ...twoYears.map(([after, days]) => ({ after, days })),
  { after: 30 },
  ...sinceJune,
]);

export interface SymptomRecord {
  readonly symptom: Symptom;
  readonly label: string;
  readonly dates: readonly CalendarDate[];
}

const datesIn = (months: Readonly<Record<string, readonly number[]>>) =>
  Object.entries(months)
    .flatMap(([month, days]) =>
      days.map((day) => date(`${month}-${String(day).padStart(2, "0")}`)),
    )
    .sort()
    .reverse();

export const symptomRecords: readonly SymptomRecord[] = [
  {
    symptom: "cramps-pain",
    label: "Cramps or pain",
    dates: datesIn({
      "2026-12": [7, 8, 9],
      "2026-11": [9, 10, 24],
      "2026-10": [7, 8, 9, 10],
      "2026-09": [5, 6],
      "2026-08": [10, 11, 12, 27],
      "2026-07": [11, 12, 13],
      "2026-06": [14, 15],
      "2026-03": [3, 4],
      "2025-11": [18, 19, 20],
      "2025-08": [4],
    }),
  },
  {
    symptom: "headache",
    label: "Headache",
    dates: datesIn({ "2026-12": [2, 19], "2026-10": [22], "2026-07": [30] }),
  },
  {
    symptom: "bloating",
    label: "Bloating",
    dates: datesIn({ "2026-11": [8] }),
  },
];

export const daysOf = (count: number) =>
  `${String(count)} ${count === 1 ? "day" : "days"}`;

export const datesOf = ({ start, end }: RecordedPeriod) =>
  end ? dateRange(start, end, "short") : monthDay(start, "short");

export const yearOf = (day: CalendarDate) =>
  formatCalendarDate(day, { year: "numeric" });

export const monthOf = (day: CalendarDate) =>
  formatCalendarDate(day, { month: "long" });

export function groupBy<T>(
  items: readonly T[],
  keyOf: (item: T) => string,
): (readonly [string, readonly T[]])[] {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return [...groups];
}

const average = (values: readonly number[]) =>
  Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);

const rangeOf = (values: readonly number[]) =>
  `from ${String(Math.min(...values))} to ${String(Math.max(...values))} days`;

export function summaryOf(history: readonly RecordedPeriod[]) {
  const cycles = history
    .flatMap(({ before }, index) => {
      const opening = history[index + 1];
      return typeof before === "number" && opening
        ? [{ start: opening.start, days: before }]
        : [];
    })
    .reverse();
  const cycleDays = cycles.map(({ days }) => days);
  const lengths = history.flatMap(({ days }) => days ?? []);
  const oldest = history.at(-1)?.start ?? today;
  return {
    cycles: cycles.slice(-6),
    hasMoreCycles: cycles.length > 6,
    average: average(cycleDays),
    cycleNote: `Average of ${String(cycles.length)} recorded cycles, ${rangeOf(cycleDays)}`,
    length: average(lengths),
    lengthNote: `Average of ${String(lengths.length)}, ${rangeOf(lengths)}`,
    count: history.length,
    since:
      yearOf(oldest) === yearOf(today)
        ? `Since ${monthOf(oldest)}`
        : `Since ${monthOf(oldest)} ${yearOf(oldest)}`,
    notCounted: history.flatMap((period, index) => {
      const opening = history[index + 1];
      return [
        ...(period.before === "gap" && opening
          ? [
              {
                dates: `${monthDay(opening.start, "short")} to ${monthDay(period.start, "short")}`,
                reason: "Spans an incomplete history gap",
              },
            ]
          : []),
        ...(period.end
          ? []
          : [
              {
                dates: `Period from ${monthDay(period.start, "short")}`,
                reason: "Last day not recorded",
              },
            ]),
      ];
    }),
  };
}
