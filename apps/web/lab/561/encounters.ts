import type { SexualEncounter } from "@bloom/domain";
import { type accountWith, date } from "../fixtures.ts";

export const day = date("2026-12-10");
const today = date("2026-12-22");

export const synthetic: Parameters<typeof accountWith>[0] = {
  today,
  periods: [{ start: date("2026-12-01"), end: date("2026-12-05") }],
  logged: [
    { date: date("2026-12-10"), hasSpotting: true, hasOther: false },
    { date: date("2026-12-17"), hasSpotting: false, hasOther: true },
    { date: date("2026-12-18"), hasSpotting: true, hasOther: true },
  ],
  observations: [{ date: day, spotting: "spotting-noticed", mood: ["calm"] }],
};
export const periods = [
  {
    id: "synthetic-period-1",
    revision: 1,
    start: date("2026-12-01"),
    end: date("2026-12-05"),
  },
];

export const two: readonly SexualEncounter[] = [
  {
    date: day,
    activityLabel: "partnered",
    ownOrgasm: "yes",
    reportedProtectionMethods: ["condom", "contraceptive-pill"],
  },
  { date: day, activityLabel: "solo" },
];
