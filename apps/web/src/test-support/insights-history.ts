import { gapId, summarizeSymptoms } from "@bloom/domain";
import type { DailyObservation, GapAnchor } from "@bloom/domain";
import { day } from "@bloom/domain/test-support/calendar-dates";
import type { History } from "../app/history.ts";

export type Dates = readonly [start: string, end?: string];

const accountId = "account-test-1";
const dataRevision = 1;

export const readPeriods = (
  periods: readonly Dates[],
  gaps: readonly GapAnchor[] = [],
): History["periods"] => ({
  kind: "read",
  value: {
    accountId,
    dataRevision,
    periods: periods.map(([start, end], index) => ({
      id: `p${String(index + 1)}`,
      revision: 1,
      start: day(start),
      ...(end !== undefined && { end: day(end) }),
    })),
    gaps: gaps.map((anchor) => ({ id: gapId(anchor), anchor })),
  },
});

export const readSymptoms = (
  days: Readonly<Record<string, DailyObservation["symptoms"]>> = {},
): History["symptoms"] => ({
  kind: "read",
  value: {
    accountId,
    dataRevision,
    symptoms: summarizeSymptoms(
      Object.entries(days).map(([date, symptoms]) => ({
        date: day(date),
        ...(symptoms && { symptoms }),
      })),
    ),
  },
});
