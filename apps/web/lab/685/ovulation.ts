import type { CalendarDate } from "@bloom/domain";
import { date } from "../fixtures.ts";

export type MarkLook = "line" | "band" | "one day";

export interface Month {
  readonly today: CalendarDate;
  readonly selected?: CalendarDate;
}

export const cycle = {
  period: { start: date("2026-11-26"), end: date("2026-11-30") },
  around: date("2026-12-11"),
  could: { from: date("2026-12-05"), to: date("2026-12-19") },
  may: { from: date("2026-12-21"), to: date("2026-12-29") },
  headsUp: [date("2026-12-20"), date("2026-12-21")],
  logs: [
    date("2026-12-01"),
    date("2026-12-03"),
    date("2026-12-07"),
    date("2026-12-08"),
  ],
};

export const likelyDay: Month = {
  today: date("2026-12-08"),
  selected: date("2026-12-11"),
};
export const possibleDay: Month = {
  today: date("2026-12-08"),
  selected: date("2026-12-16"),
};
export const underWay: Month = { today: date("2026-12-14") };
