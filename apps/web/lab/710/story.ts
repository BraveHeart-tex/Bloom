import { date } from "../fixtures.ts";

const inFiveDays = {
  today: date("2026-12-27"),
  start: date("2026-12-03"),
  end: date("2026-12-07"),
  expected: { from: date("2027-01-01"), to: date("2027-01-05") },
} as const;

export const countdown = {
  ...inFiveDays,
  lead: "Period in",
  count: "5 days",
  date: "Around January 1",
  rows: [
    { name: "Cycle phase", value: "Luteal phase" },
    { name: "Ovulation", value: "Around Jan 16" },
    { name: "Fertile window", value: "Jan 11 to 16" },
  ],
} as const;

export type Scene = typeof countdown;
