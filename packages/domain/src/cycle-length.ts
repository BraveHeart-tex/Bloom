import { compareCalendarDates, inclusiveSpan } from "./calendar-date";
import type { CalendarDate } from "./calendar-date";
import type { IncompleteHistoryGap, PeriodId } from "./incomplete-history-gap";

interface RecordedStart {
  readonly id: PeriodId;
  readonly start: CalendarDate;
}

interface CycleLength {
  readonly from: CalendarDate;
  readonly to: CalendarDate;
  readonly days: number;
}

function gapSpans(
  periods: readonly RecordedStart[],
  gaps: readonly IncompleteHistoryGap[],
): readonly (readonly [CalendarDate, CalendarDate])[] {
  const starts = new Map(periods.map((period) => [period.id, period.start]));
  return gaps.flatMap(({ anchor }) => {
    if (anchor.kind !== "between") {
      return [];
    }
    const earlier = starts.get(anchor.earlier);
    const later = starts.get(anchor.later);
    if (earlier === undefined || later === undefined) {
      return [];
    }
    return [
      compareCalendarDates(earlier, later) <= 0
        ? ([earlier, later] as const)
        : ([later, earlier] as const),
    ];
  });
}

export function cycleLengths(
  periods: readonly RecordedStart[],
  gaps: readonly IncompleteHistoryGap[],
): readonly CycleLength[] {
  const starts = periods
    .map((period) => period.start)
    .sort(compareCalendarDates);
  const spans = gapSpans(periods, gaps);
  return starts.slice(1).flatMap((to, index) => {
    const from = starts[index];
    if (from === undefined) {
      return [];
    }
    const holdsGap = spans.some(
      ([first, last]) =>
        compareCalendarDates(first, from) <= 0 &&
        compareCalendarDates(last, to) >= 0,
    );
    return holdsGap ? [] : [{ from, to, days: inclusiveSpan(from, to) - 1 }];
  });
}
