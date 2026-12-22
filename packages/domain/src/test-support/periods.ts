import * as fc from "fast-check";
import type { CalendarDate, IncompleteHistoryGap, Period } from "../index";
import { day, impossibleDateTexts, polyfillTemporal } from "./calendar-dates";

const historyOrigin = "2024-01-01";

function offsetDay(offset: number): CalendarDate {
  return day(
    polyfillTemporal.PlainDate.from(historyOrigin)
      .add({ days: offset })
      .toString(),
  );
}

export interface PeriodAt {
  readonly startOffset: number;
  readonly endOffset?: number;
}

export function periodAt({ startOffset, endOffset }: PeriodAt): Period {
  return endOffset === undefined
    ? { start: offsetDay(startOffset) }
    : { start: offsetDay(startOffset), end: offsetDay(endOffset) };
}

export function occupiedOffsets({ startOffset, endOffset }: PeriodAt): {
  readonly first: number;
  readonly last: number;
} {
  return { first: startOffset, last: endOffset ?? startOffset };
}

export const periodPlacements = (window = 120): fc.Arbitrary<PeriodAt> =>
  fc
    .tuple(
      fc.integer({ min: 0, max: window }),
      fc.option(fc.integer({ min: 0, max: 12 }), { nil: undefined }),
    )
    .map(([startOffset, length]) =>
      length === undefined
        ? { startOffset }
        : { startOffset, endOffset: startOffset + length },
    );

export const periods = (): fc.Arbitrary<Period> =>
  periodPlacements(4000).map(periodAt);

export const endBeforeStartPeriods = () =>
  fc
    .tuple(fc.integer({ min: 0, max: 4000 }), fc.integer({ min: 1, max: 400 }))
    .map(([startOffset, before]) => ({
      start: offsetDay(startOffset),
      end: offsetDay(startOffset - before),
    }));

const notCalendarDates = () =>
  fc.oneof(
    impossibleDateTexts(),
    fc.constantFrom(null, 0, 20240101, true, "", "2024-1-01", {}, []),
  );

export const malformedPeriodInputs = () =>
  fc.oneof(
    fc.constantFrom(null, undefined, 0, "2024-01-01", [], true),
    fc.constant({}),
    fc.constant({ end: "2024-01-05" }),
    notCalendarDates().map((start) => ({ start })),
    notCalendarDates().map((end) => ({ start: "2024-01-01", end })),
    fc
      .constantFrom("id", "flow", "length", "ongoing", "typicalEnd")
      .map((key) => ({ start: "2024-01-01", [key]: "x" })),
  );

export interface HistoryPeriod extends Period {
  readonly id: string;
  readonly at: PeriodAt;
}

export const periodHistories = (
  minLength = 0,
  maxLength = 8,
): fc.Arbitrary<readonly HistoryPeriod[]> =>
  fc
    .array(
      fc.record({
        after: fc.integer({ min: 1, max: 60 }),
        length: fc.option(fc.integer({ min: 0, max: 10 }), { nil: undefined }),
      }),
      { minLength, maxLength },
    )
    .map((steps) => {
      const history: HistoryPeriod[] = [];
      let lastOccupied = -1;
      for (const [index, { after, length }] of steps.entries()) {
        const startOffset = lastOccupied + after;
        const at: PeriodAt =
          length === undefined
            ? { startOffset }
            : { startOffset, endOffset: startOffset + length };
        history.push({ id: `period-${String(index)}`, at, ...periodAt(at) });
        lastOccupied = occupiedOffsets(at).last;
      }
      return history;
    });

export interface GappedHistory {
  readonly ordered: readonly HistoryPeriod[];
  readonly periods: readonly HistoryPeriod[];
  readonly gappedIntervals: ReadonlySet<number>;
  readonly gaps: readonly IncompleteHistoryGap[];
}

export const gappedHistories = (): fc.Arbitrary<GappedHistory> =>
  periodHistories(0, 10).chain((history) =>
    fc
      .tuple(
        fc.subarray(
          history.slice(1).map((_, index) => index),
          { minLength: 0 },
        ),
        fc.boolean(),
        fc.boolean(),
        fc.shuffledSubarray([...history], {
          minLength: history.length,
          maxLength: history.length,
        }),
      )
      .map(([intervals, before, after, shuffled]) => {
        const gaps: IncompleteHistoryGap[] = intervals.map((index) => ({
          anchor: {
            kind: "between",
            earlier: history[index]?.id ?? "",
            later: history[index + 1]?.id ?? "",
          },
        }));
        const earliest = history[0];
        const latest = history.at(-1);
        if (before && earliest !== undefined) {
          gaps.push({
            anchor: { kind: "before-earliest", earliest: earliest.id },
          });
        }
        if (after && latest !== undefined) {
          gaps.push({ anchor: { kind: "after-latest", latest: latest.id } });
        }
        return {
          ordered: history,
          periods: shuffled,
          gappedIntervals: new Set(intervals),
          gaps,
        };
      }),
  );
