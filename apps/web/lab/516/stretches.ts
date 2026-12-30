import type { CalendarDate } from "@bloom/domain";
import { accountWith, date } from "../fixtures.ts";

export const today = date("2026-12-22");
export const periods = [
  { start: date("2026-10-02"), end: date("2026-10-06") },
  { start: date("2026-12-01"), end: date("2026-12-05") },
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

export const before: Stretch = { to: date("2026-10-01") };

export const between: Stretch = {
  from: date("2026-10-07"),
  to: date("2026-11-30"),
};

export const after: Stretch = { from: date("2026-12-06"), to: today };
