import { accountWith, date } from "../fixtures.ts";

const spotting = (day: string) => ({
  date: date(day),
  hasSpotting: true,
  hasOther: false,
});
const other = (day: string) => ({
  date: date(day),
  hasSpotting: false,
  hasOther: true,
});
const both = (day: string) => ({
  date: date(day),
  hasSpotting: true,
  hasOther: true,
});

const period = { start: date("2026-12-01"), end: date("2026-12-05") };

export const markersInAdjacentWeeks = {
  today: date("2026-12-29"),
  periods: [period],
  logged: [
    spotting("2026-12-10"),
    other("2026-12-17"),
    spotting("2026-12-23"),
    both("2026-12-24"),
    spotting("2026-12-30"),
    both("2026-12-31"),
  ],
};

export const markersInPeriods = {
  today: date("2026-12-29"),
  periods: [period, { start: date("2026-12-26"), end: date("2026-12-29") }],
  logged: [
    both("2026-12-01"),
    spotting("2026-12-03"),
    other("2026-12-05"),
    both("2026-12-08"),
    other("2026-12-22"),
    spotting("2026-12-26"),
    other("2026-12-27"),
    both("2026-12-29"),
  ],
};

export const markersOnToday = {
  today: date("2026-12-24"),
  periods: [period],
  logged: [
    spotting("2026-12-10"),
    both("2026-12-17"),
    other("2026-12-23"),
    both("2026-12-24"),
    spotting("2026-12-31"),
  ],
};

export type CalendarState = Parameters<typeof accountWith>[0] &
  typeof markersOnToday;
