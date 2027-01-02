import type { CalendarDate, Period } from "@bloom/domain";
import type { Scene } from "../632/scenes.ts";
import { date } from "../fixtures.ts";

export interface CycleScene extends Scene {
  readonly ovulation?: CalendarDate;
  readonly fertile?: Required<Period>;
  readonly laterOvulations?: readonly [CalendarDate, CalendarDate];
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
  laterOvulations: [date("2027-01-10"), date("2027-02-07")],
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
