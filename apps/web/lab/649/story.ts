import type { AccountSession } from "../../src/local";
import { accountWith, date } from "../fixtures.ts";

const today = date("2026-12-31");
const recent = date("2026-12-29");

export const nothingYet = accountWith({ today });
export const recordsStart: AccountSession = {
  ...accountWith({
    today,
    periods: [{ start: recent }],
    isOnboardingDue: true,
  }),
  recordPeriodStart: () =>
    Promise.resolve({
      kind: "committed",
      dataRevision: 1,
      value: { id: "synthetic-period-1", revision: 1, start: recent },
    }),
};
