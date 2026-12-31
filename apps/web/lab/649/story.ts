import { accountWith, date } from "../fixtures.ts";

const today = date("2026-12-31");
export const recent = date("2026-12-29");

export const nothingRecorded = accountWith({ today, isOnboardingDue: true });
export const recordedRecent = accountWith({
  today,
  periods: [{ start: recent }],
});
