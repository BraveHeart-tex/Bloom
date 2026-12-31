import { accountWith, date } from "../fixtures.ts";

const today = date("2026-12-31");
export const recent = date("2026-12-29");
export const earlier = date("2026-12-10");

export const nothingRecorded = accountWith({ today });
export const recordedRecent = accountWith({
  today,
  periods: [{ start: recent }],
});
export const recordedEarlier = accountWith({
  today,
  periods: [{ start: earlier }],
});
export const recordedWithLength = accountWith({
  today,
  periods: [{ start: recent, end: date("2027-01-01") }],
  usualPeriodLength: 4,
});
