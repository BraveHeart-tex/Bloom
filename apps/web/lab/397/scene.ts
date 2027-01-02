import { addDays } from "@bloom/domain";
import { symptomDays } from "../584/history.ts";
import { accountWith, date } from "../fixtures.ts";

const today = date("2026-12-22");
const starts = [
  "2026-07-10",
  "2026-08-07",
  "2026-09-05",
  "2026-10-03",
  "2026-11-01",
  "2026-11-29",
].map(date);

export const account = accountWith({
  today,
  periods: starts.map((start) => ({ start, end: addDays(start, 4) })),
  logged: [
    { date: date("2026-12-09"), hasSpotting: true, hasOther: false },
    { date: date("2026-12-14"), hasSpotting: false, hasOther: true },
    { date: date("2026-12-18"), hasSpotting: false, hasOther: true },
  ],
  observations: symptomDays,
  isSexualActivityOn: true,
  usualPeriodLength: 5,
  cycleLength: 28,
  estimates: {
    lutealStart: date("2026-12-14"),
    ovulation: date("2027-01-10"),
    cycleLength: 28,
  },
  expectedPeriod: {
    start: date("2026-12-27"),
    end: date("2026-12-31"),
    later: [
      { start: date("2027-01-24"), end: date("2027-01-28") },
      { start: date("2027-02-21"), end: date("2027-02-25") },
    ],
    basis: {
      kind: "recorded-cycles",
      cycleLength: 28,
      count: 5,
      mean: 28.4,
      shortest: 28,
      longest: 29,
    },
  },
});
