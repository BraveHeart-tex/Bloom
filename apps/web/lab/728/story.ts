import type { Period } from "@bloom/domain";
import type { AccountSession } from "../../src/local";
import { accountWith, date } from "../fixtures.ts";

export type SheetKind = "record" | "edit" | "last-day" | "onboarding";

export interface SheetScene {
  readonly kind: SheetKind;
  readonly account: AccountSession;
  readonly title: string;
  readonly start?: Period["start"];
  readonly end?: Period["start"];
  readonly field: "start" | "end";
  readonly isFilledIn?: boolean;
  readonly recorded?: readonly Period[];
  readonly problem?: {
    readonly title: string;
    readonly detail: string;
    readonly canRetry?: boolean;
  };
}

const before = [
  { start: date("2026-11-14"), end: date("2026-11-18") },
  { start: date("2026-12-12"), end: date("2026-12-16") },
];
const first = date("2027-01-08");
const last = date("2027-01-12");

const record = {
  kind: "record",
  title: "Record period",
  account: accountWith({ today: date("2027-01-11"), periods: before }),
} as const;

export const recordFirstDay: SheetScene = {
  ...record,
  start: first,
  end: last,
  field: "start",
};
export const recordLastDay: SheetScene = { ...recordFirstDay, field: "end" };
export const recordEmpty: SheetScene = {
  ...record,
  start: date("2027-01-11"),
  field: "start",
};
export const recordAhead: SheetScene = {
  ...record,
  account: accountWith({
    today: date("2027-01-14"),
    periods: before,
    usualPeriodLength: 5,
  }),
  start: date("2027-01-14"),
  end: date("2027-01-18"),
  field: "end",
  isFilledIn: true,
};

export const editLastDay: SheetScene = {
  kind: "edit",
  title: "Edit period",
  account: accountWith({
    today: date("2027-01-20"),
    periods: [...before, { start: first, end: last }],
  }),
  start: first,
  end: last,
  field: "end",
};
export const editFirstDay: SheetScene = { ...editLastDay, field: "start" };
export const editNotSaved: SheetScene = {
  ...editLastDay,
  problem: {
    title: "Not saved",
    detail: "January 8 to 12 are still chosen. Try again.",
    canRetry: true,
  },
};

export const addLastDay: SheetScene = {
  kind: "last-day",
  title: "When was the last day?",
  account: accountWith({
    today: last,
    periods: [...before, { start: first }],
  }),
  start: first,
  end: last,
  field: "end",
};

const otherPeriod = { start: date("2027-01-02"), end: date("2027-01-05") };
const second = date("2027-01-27");

export const addLastDayOther: SheetScene = {
  ...addLastDay,
  account: accountWith({
    today: date("2027-01-31"),
    periods: [otherPeriod, { start: second }],
  }),
  recorded: [otherPeriod],
  start: second,
  end: date("2027-01-31"),
};
export const addLastDayRefused: SheetScene = {
  ...addLastDayOther,
  end: date("2027-01-25"),
  problem: {
    title: "January 25 is before your period started",
    detail: "Nothing was saved. Choose January 27 or later.",
  },
};
export const changeLastDay: SheetScene = {
  ...addLastDay,
  title: "Change last day",
  account: accountWith({
    today: date("2026-12-31"),
    periods: [{ start: date("2026-12-31"), end: date("2027-01-04") }],
  }),
  start: date("2026-12-31"),
  end: date("2027-01-04"),
};

export const onboardingStart: SheetScene = {
  kind: "onboarding",
  title: "When did your last period start?",
  account: accountWith({ today: date("2027-01-11") }),
  field: "start",
};
export const onboardingChosen: SheetScene = {
  ...onboardingStart,
  start: first,
};
