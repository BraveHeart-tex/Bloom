import { calendarMonth } from "@bloom/domain";
import type { CalendarDate, Period } from "@bloom/domain";
import type { Scene } from "../632/scenes.ts";
import { date } from "../fixtures.ts";

export interface CycleScene extends Scene {
  readonly ovulation?: CalendarDate;
  readonly fertile?: Required<Period>;
  readonly shown?: CalendarDate;
  readonly laterEstimate?: Required<Period>;
  readonly lateSince?: CalendarDate;
}

const december = (...days: readonly number[]) =>
  days.map((day) => date(`2026-12-${String(day).padStart(2, "0")}`));

const span = (start: string, end: string) => ({
  start: date(start),
  end: date(end),
});

const recorded = span("2026-12-03", "2026-12-07");

const nextDates = {
  ovulation: date("2026-12-15"),
  fertile: span("2026-12-10", "2026-12-15"),
  estimate: span("2026-12-29", "2027-01-02"),
  headsUp: december(28, 29),
};

export const busyMonth: CycleScene = {
  today: date("2026-12-12"),
  period: recorded,
  gap: span("2026-12-01", "2026-12-02"),
  ...nextDates,
  spotting: december(2, 9),
  logs: december(2, 4, 5, 8, 9, 11, 12),
  intimacy: december(5, 11),
};

export const ordinaryMonth: CycleScene = {
  today: date("2026-12-12"),
  period: recorded,
  ...nextDates,
  logs: december(3, 4, 9),
};

export const fertileDay: CycleScene = {
  ...ordinaryMonth,
  selected: date("2026-12-13"),
};

export const ovulationDay: CycleScene = {
  ...ordinaryMonth,
  selected: date("2026-12-15"),
};

export const expectedDay: CycleScene = {
  ...ordinaryMonth,
  selected: date("2026-12-29"),
};

export const ovulationToday: CycleScene = {
  ...ordinaryMonth,
  today: date("2026-12-15"),
  logs: december(3, 4, 9, 15),
  intimacy: december(15),
};

export const ovulationPassed: CycleScene = {
  ...ordinaryMonth,
  today: date("2026-12-16"),
};

export const ovulationOnPeriod: CycleScene = {
  today: date("2026-12-12"),
  selected: date("2026-12-13"),
  period: span("2026-12-03", "2026-12-13"),
  ovulation: date("2026-12-13"),
  fertile: span("2026-12-08", "2026-12-13"),
  estimate: span("2026-12-27", "2027-01-02"),
  logs: december(3, 4, 9),
};

export const nextMonth: CycleScene = {
  ...ordinaryMonth,
  shown: date("2027-01-01"),
  ovulation: date("2027-01-10"),
  fertile: span("2027-01-05", "2027-01-10"),
  laterEstimate: span("2027-01-24", "2027-01-28"),
};

export const lateMonth: CycleScene = {
  today: date("2026-12-31"),
  period: recorded,
  lateSince: date("2026-12-29"),
  logs: december(3, 4, 9),
};

export const noEstimate: CycleScene = {
  today: date("2026-12-12"),
  period: recorded,
  logs: december(3, 4, 9),
};

export const isIn = (day: CalendarDate, span: Period | undefined) =>
  span !== undefined && span.start <= day && day <= (span.end ?? span.start);

export const isExpectedOn = (scene: CycleScene, day: CalendarDate) =>
  isIn(day, scene.estimate) || isIn(day, scene.laterEstimate);

export const isFertileOn = (
  { today, fertile }: CycleScene,
  day: CalendarDate,
) => isIn(day, fertile) && fertile !== undefined && today <= fertile.end;

export function daysOf(scene: CycleScene) {
  const { today, period, otherPeriods = [] } = scene;
  const { days, blanks } = calendarMonth(scene.shown ?? today);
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
    expected: days.map((day) => isExpectedOn(scene, day)),
    expectedStarted:
      scene.estimate?.start !== undefined &&
      days.every((day) => day > (scene.estimate?.start ?? day)),
    expectedContinues:
      scene.estimate?.end !== undefined &&
      days.every((day) => day < (scene.estimate?.end ?? day)),
    late: days.map((day) => day === scene.lateSince),
    fertile: days.map((day) => isFertileOn(scene, day) && !isRecorded(day)),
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
