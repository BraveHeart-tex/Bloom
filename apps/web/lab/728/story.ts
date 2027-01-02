import type { Period } from "@bloom/domain";
import { accountWith, date } from "../fixtures.ts";
import { countdown } from "../710/story.ts";

export const weekAhead = countdown;

const earlier = [
  { start: date("2026-11-14"), end: date("2026-11-18") },
  { start: date("2026-12-12"), end: date("2026-12-16") },
];

export interface RecordScene {
  readonly account: ReturnType<typeof accountWith>;
  readonly dates: Period;
  readonly field: "start" | "end";
}

export const acrossWeeks: RecordScene = {
  account: accountWith({ today: date("2027-01-11"), periods: earlier }),
  dates: { start: date("2027-01-08"), end: date("2027-01-12") },
  field: "start",
};
