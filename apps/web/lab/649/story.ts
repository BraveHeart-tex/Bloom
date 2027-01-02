import { accountWith, date } from "../fixtures.ts";

const today = date("2026-12-31");
export const recent = date("2026-12-29");

export const nothingYet = accountWith({ today });
export const recordedRecent = accountWith({
  today,
  periods: [{ start: recent }],
});
