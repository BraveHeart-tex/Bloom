import type { CalendarDate } from "@bloom/domain";
import { accountWith, date } from "../fixtures.ts";

export const today = date("2026-12-22");
const october = { start: date("2026-10-02"), end: date("2026-10-06") };
const december = { start: date("2026-12-01"), end: date("2026-12-05") };
export const periods = [october, december];

export const account = accountWith({ today, periods });

export interface Stretch {
  readonly from?: CalendarDate;
  readonly to: CalendarDate;
  readonly name: string;
  readonly shortName: string;
  readonly ask: string;
  readonly effect: string;
  readonly removal: string;
}

const staysAsItIs = "Your recorded periods stay as they are.";

export const before: Stretch = {
  to: date("2026-10-01"),
  name: "Before October 2",
  shortName: "Before Oct 2",
  ask: "Mark the time before October 2 as incomplete if you had periods then and don’t know their dates.",
  effect: staysAsItIs,
  removal: staysAsItIs,
};

export const between: Stretch = {
  from: date("2026-10-07"),
  to: date("2026-11-30"),
  name: "October 7 to November 30",
  shortName: "Oct 7 to Nov 30",
  ask: "Mark October 7 to November 30 as incomplete if you had a period then and don’t know its dates.",
  effect: "Bloom won’t count this time as one cycle.",
  removal: "Bloom can count this time as one cycle again.",
};

export const after: Stretch = {
  from: date("2026-12-06"),
  to: today,
  name: "After December 5",
  shortName: "After Dec 5",
  ask: "Mark the time after December 5 as incomplete if you had a period since then and don’t know its dates.",
  effect: staysAsItIs,
  removal: staysAsItIs,
};

export const stretches = [before, between, after];
