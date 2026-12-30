import type { CalendarDate } from "@bloom/domain";
import { accountWith, date } from "../fixtures.ts";

export const today = date("2026-12-22");
export const periods = [
  { start: date("2026-10-02"), end: date("2026-10-06") },
  { start: date("2026-12-01"), end: date("2026-12-05") },
];
export const logged = [
  { date: date("2026-11-12"), hasSpotting: true, hasOther: false },
  { date: date("2026-11-19"), hasSpotting: false, hasOther: true },
  { date: date("2026-12-10"), hasSpotting: true, hasOther: true },
  { date: date("2026-12-17"), hasSpotting: false, hasOther: true },
];
export const recorded = periods.map((period, index) => ({
  ...period,
  id: `synthetic-period-${String(index + 1)}`,
  revision: 1,
}));

export const account = accountWith({ today, periods });

export interface Stretch {
  readonly from?: CalendarDate;
  readonly to: CalendarDate;
}

export const between: Stretch = {
  from: date("2026-10-07"),
  to: date("2026-11-30"),
};
