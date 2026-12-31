import { calendarMonth } from "@bloom/domain";
import type { CalendarDate, Period } from "@bloom/domain";
import { date } from "../fixtures.ts";

export interface Scene {
  readonly today: CalendarDate;
  readonly period?: Period;
  readonly otherPeriods?: readonly Period[];
  readonly estimate?: Period;
  readonly gap?: Period;
  readonly headsUp?: readonly CalendarDate[];
  readonly spotting?: readonly CalendarDate[];
  readonly logs?: readonly CalendarDate[];
  readonly intimacy?: readonly CalendarDate[];
}

const december = (...days: readonly number[]) =>
  days.map((day) => date(`2026-12-${String(day).padStart(2, "0")}`));

const span = (start: string, end: string): Period => ({
  start: date(start),
  end: date(end),
});

const ended = span("2026-12-21", "2026-12-25");
const cycleBefore = span("2026-11-26", "2026-11-30");

export const recordedMonth: Scene = {
  today: date("2026-12-22"),
  period: span("2026-12-08", "2026-12-12"),
  spotting: december(4, 17),
  logs: december(4, 9, 10, 15, 20),
};

export const onlyToday: Scene = { today: date("2026-12-22") };

export const busyMonth: Scene = {
  today: date("2026-12-29"),
  period: span("2026-12-28", "2027-01-01"),
  otherPeriods: [span("2026-12-10", "2026-12-14")],
  gap: span("2026-12-01", "2026-12-09"),
  spotting: december(3, 18, 24),
  logs: december(3, 11, 12, 18, 21, 24, 28, 29),
  intimacy: december(6, 18, 22),
};

export const firstDay: Scene = {
  today: date("2026-12-23"),
  period: span("2026-12-23", "2026-12-27"),
  logs: december(16, 23),
  headsUp: december(28, 29),
};

export const lastDay: Scene = {
  today: date("2026-12-25"),
  period: ended,
  logs: december(21, 22, 25),
  headsUp: december(26, 27),
};

export const afterPeriod: Scene = {
  today: date("2026-12-26"),
  period: ended,
  headsUp: december(26, 27),
};

export const headsUpOver: Scene = {
  today: date("2026-12-28"),
  period: ended,
  logs: december(21, 22, 25),
};

export const spottingLogged: Scene = {
  today: date("2026-12-26"),
  period: ended,
  logs: december(21, 22),
  spotting: december(26),
  headsUp: december(26, 27),
};

export const expectedDay: Scene = {
  today: date("2026-12-18"),
  period: cycleBefore,
  estimate: span("2026-12-24", "2026-12-24"),
  logs: december(9, 14),
  headsUp: december(23, 24),
};

export const expectedRange: Scene = {
  ...expectedDay,
  estimate: span("2026-12-24", "2026-12-28"),
};

const isWithin = (day: CalendarDate, span: Period | undefined) =>
  span !== undefined && span.start <= day && day <= (span.end ?? span.start);

export type Mark = ReturnType<typeof marksOf>;

export function marksOf(scene: Scene) {
  const { days, blanks } = calendarMonth(scene.today);
  const periods = [scene.period, ...(scene.otherPeriods ?? [])];
  const recorded = days.map((day) => periods.some((p) => isWithin(day, p)));
  const spotting = days.map((day) => scene.spotting?.includes(day) === true);
  return {
    days,
    blanks,
    passed: days.map((day, i) => recorded[i] === true && day <= scene.today),
    ahead: days.map((day, i) => recorded[i] === true && day > scene.today),
    estimate: days.map((day) => isWithin(day, scene.estimate)),
    incomplete: days.map((day) => isWithin(day, scene.gap)),
    spotting,
    headsUp: withoutLogged(scene.headsUp, days, spotting),
    logs: days.map((day) => scene.logs?.includes(day) === true),
    intimacy: days.map((day) => scene.intimacy?.includes(day) === true),
    today: days.map((day) => day === scene.today),
  };
}

const withoutLogged = (
  headsUp: readonly CalendarDate[] = [],
  days: readonly CalendarDate[],
  spotting: readonly boolean[],
) => days.map((day, index) => headsUp.includes(day) && !spotting[index]);
