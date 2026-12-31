import {
  addDays,
  type CalendarDate,
  type DailyObservation,
  type Symptom,
} from "@bloom/domain";
import { date } from "../fixtures.ts";

export const today = date("2026-12-22");

export interface RecordedPeriod {
  readonly start: CalendarDate;
  readonly end: CalendarDate | undefined;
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

const recordedOn = (
  symptom: Symptom,
  months: Readonly<Record<string, readonly number[]>>,
): readonly DailyObservation[] =>
  Object.entries(months).flatMap(([month, days]) =>
    days.map((day) => ({
      date: date(`${month}-${String(day).padStart(2, "0")}`),
      symptoms: { [symptom]: "unspecified" },
    })),
  );

export const symptomDays: readonly DailyObservation[] = [
  ...recordedOn("cramps-pain", {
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
  ...recordedOn("headache", {
    "2026-12": [2, 19],
    "2026-10": [22],
    "2026-07": [30],
  }),
  ...recordedOn("bloating", { "2026-11": [8] }),
];
