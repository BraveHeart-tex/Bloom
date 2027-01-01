import { calendarMonth } from "@bloom/domain";
import type { CalendarDate, Period } from "@bloom/domain";
import type { Scene } from "../632/scenes.ts";
import { date } from "../fixtures.ts";

export interface CycleScene extends Scene {
  readonly ovulation?: CalendarDate;
  readonly fertile?: Required<Period>;
}

const december = (...days: readonly number[]) =>
  days.map((day) => date(`2026-12-${String(day).padStart(2, "0")}`));

const span = (start: string, end: string) => ({
  start: date(start),
  end: date(end),
});

export const busyMonth: CycleScene = {
  today: date("2026-12-12"),
  period: span("2026-12-03", "2026-12-07"),
  gap: span("2026-12-01", "2026-12-02"),
  ovulation: date("2026-12-15"),
  fertile: span("2026-12-10", "2026-12-15"),
  estimate: span("2026-12-29", "2027-01-02"),
  headsUp: december(28, 29),
  spotting: december(2, 9),
  logs: december(2, 4, 5, 8, 9, 11, 12),
  intimacy: december(5, 11),
};

export const isIn = (day: CalendarDate, span: Period | undefined) =>
  span !== undefined && span.start <= day && day <= (span.end ?? span.start);

export function daysOf(scene: CycleScene) {
  const { today, period, otherPeriods = [] } = scene;
  const { days, blanks } = calendarMonth(today);
  const periods = [...otherPeriods, ...(period ? [period] : [])];
  const isRecorded = (day: CalendarDate) =>
    periods.some((recorded) => isIn(day, recorded));
  const has = (dates: readonly CalendarDate[] | undefined, day: CalendarDate) =>
    dates?.includes(day) === true;
  return {
    days,
    blanks,
    passed: days.map((day) => isRecorded(day) && day <= today),
    ahead: days.map((day) => isRecorded(day) && day > today),
    expected: days.map((day) => isIn(day, scene.estimate)),
    expectedContinues: days.every((day) => day < (scene.estimate?.end ?? day)),
    fertile: days.map((day) => isIn(day, scene.fertile)),
    ovulation: days.map((day) => day === scene.ovulation && day >= today),
    incomplete: days.map((day) => isIn(day, scene.gap)),
    spotting: days.map((day) => has(scene.spotting, day)),
    headsUp: days.map(
      (day) => has(scene.headsUp, day) && !has(scene.spotting, day),
    ),
    logs: days.map((day) => has(scene.logs, day)),
    intimacy: days.map((day) => has(scene.intimacy, day)),
  };
}

export type MonthMarks = ReturnType<typeof daysOf>;
