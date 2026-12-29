import type { CalendarDate } from "@bloom/domain";
import { accountWith, date } from "../fixtures.ts";

export const today = date("2026-12-22");
export const periods = [
  { start: date("2026-10-02"), end: date("2026-10-06") },
  { start: date("2026-12-01"), end: date("2026-12-05") },
];

export const account = accountWith({ today, periods });

export interface Stretch {
  readonly from?: CalendarDate;
  readonly to: CalendarDate;
  readonly name: string;
  readonly shortName: string;
  readonly ask: string;
}

export const before: Stretch = {
  to: date("2026-10-01"),
  name: "the time before October 2",
  shortName: "Before Oct 2",
  ask: "If you had periods before October 2, mark that time as incomplete. No dates needed.",
};

export const between: Stretch = {
  from: date("2026-10-07"),
  to: date("2026-11-30"),
  name: "October 7 to November 30",
  shortName: "Oct 7 to Nov 30",
  ask: "If you had a period between October 7 and November 30, mark that time as incomplete. Bloom won’t count it as one cycle.",
};

export const after: Stretch = {
  from: date("2026-12-06"),
  to: today,
  name: "the time after December 5",
  shortName: "After Dec 5",
  ask: "If you had a period after December 5, mark that time as incomplete. No dates needed.",
};
