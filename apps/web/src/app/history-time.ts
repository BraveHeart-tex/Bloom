import { addDays, gapId } from "@bloom/domain";
import type { CalendarDate, GapAnchor, Period } from "@bloom/domain";
import type { GapSide, PeriodHistory } from "../local";
import { dateRange, monthDay, type MonthStyle } from "./dates.ts";
import { isInPeriod } from "./month.tsx";
import type { RecordedPeriod } from "./period-date-form.tsx";

export interface HistoryTime {
  readonly anchor: GapAnchor;
  readonly days: GapSide;
}

const lastKnownDay = ({ start, end = start }: Period) => end;

export function historyTimeOf(
  day: CalendarDate,
  periods: readonly RecordedPeriod[],
): HistoryTime | undefined {
  if (periods.some((period) => isInPeriod(day, period))) return undefined;
  const earlier = periods.findLast(({ start }) => start < day);
  const later = periods.find(({ start }) => start > day);
  if (earlier && later)
    return {
      anchor: { kind: "between", earlier: earlier.id, later: later.id },
      days: { afterDay: lastKnownDay(earlier), beforeDay: later.start },
    };
  if (later)
    return {
      anchor: { kind: "before-earliest", earliest: later.id },
      days: { beforeDay: later.start },
    };
  return (
    earlier && {
      anchor: { kind: "after-latest", latest: earlier.id },
      days: { afterDay: lastKnownDay(earlier) },
    }
  );
}

export const isMarkedIncomplete = (
  time: HistoryTime | undefined,
  gaps: PeriodHistory["gaps"],
) => time !== undefined && gaps.some(({ id }) => id === gapId(time.anchor));

export function historyTimeName(
  { afterDay, beforeDay }: GapSide,
  month?: MonthStyle,
): string {
  if (!beforeDay) return afterDay ? `After ${monthDay(afterDay, month)}` : "";
  return afterDay
    ? dateRange(addDays(afterDay, 1), addDays(beforeDay, -1), month)
    : `Before ${monthDay(beforeDay, month)}`;
}
