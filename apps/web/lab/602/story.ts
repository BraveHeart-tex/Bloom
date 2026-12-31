import { accountWith, date } from "../fixtures.ts";

const earlier = [
  { start: date("2026-11-03"), end: date("2026-11-07") },
  { start: date("2026-12-01"), end: date("2026-12-05") },
];

export const today = date("2026-12-31");
export const lastDay = date("2027-01-04");
export const tooFar = date("2027-01-15");
export const furthest = date("2027-01-14");
export const beforeRecording = accountWith({ today, periods: earlier });
export const recordedAhead = accountWith({
  today,
  periods: [...earlier, { start: today, end: lastDay }],
});

export const midPeriod = {
  today: date("2026-12-29"),
  period: { start: date("2026-12-28"), end: date("2027-01-01") },
};
export const midPeriodAccount = accountWith({
  today: midPeriod.today,
  periods: [...earlier, midPeriod.period],
});
