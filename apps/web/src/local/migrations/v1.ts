import type { Migration } from "./migration";

export const v1: Migration = {
  version: 1,
  stores: {
    periods: "id, start",
    dailyObservations: "date",
    encounters: "id, date",
    historyGaps: "id",
    settings: "key",
    forecastState: "output",
    reminderIntent: "key",
    meta: "key",
  },
};
