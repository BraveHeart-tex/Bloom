import {
  addDays,
  compareCalendarDates,
  inclusiveSpan,
  parseCalendarDate,
} from "./calendar-date";
import type { CalendarDate } from "./calendar-date";
import { invalid, recordFields, valid } from "./validation";
import type { InvalidReason, Validated } from "./validation";

export interface Period {
  readonly start: CalendarDate;
  readonly end?: CalendarDate;
}

type PeriodOverlap<C extends Period, P extends Period> =
  | { readonly kind: "accepted"; readonly period: C }
  | { readonly kind: "conflict"; readonly conflicts: readonly P[] };

export function validatePeriod(input: unknown): Validated<Period> {
  const fields = recordFields(input, ["start", "end"]);
  if (fields.kind === "invalid") {
    return fields;
  }
  const reasons: InvalidReason[] = [];
  const startInput = fields.value.start;
  const endInput = fields.value.end;
  const start = parseCalendarDate(startInput);
  const end = parseCalendarDate(endInput);
  if (startInput === undefined) {
    reasons.push({ field: "start", code: "required" });
  } else if (start === undefined) {
    reasons.push({ field: "start", code: "not-a-calendar-date" });
  }
  if (endInput !== undefined && end === undefined) {
    reasons.push({ field: "end", code: "not-a-calendar-date" });
  }
  if (start === undefined || reasons.length > 0) {
    return invalid(reasons);
  }
  if (end === undefined) {
    return valid({ start });
  }
  if (compareCalendarDates(end, start) < 0) {
    return invalid([{ field: "end", code: "end-before-start" }]);
  }
  return valid({ start, end });
}

export const latestPeriodEnd = (today: CalendarDate): CalendarDate =>
  addDays(today, 14);

export function periodDuration(period: Period): number | undefined {
  return period.end === undefined
    ? undefined
    : inclusiveSpan(period.start, period.end);
}

export function endBeforePossibleSpotting(
  date: CalendarDate,
  periods: readonly Period[],
): CalendarDate | undefined {
  const latest = periods
    .filter(({ start }) => compareCalendarDates(start, date) <= 0)
    .reduce<Period | undefined>(
      (last, period) =>
        last && compareCalendarDates(last.start, period.start) > 0
          ? last
          : period,
      undefined,
    );
  const end = latest?.end;
  return end &&
    compareCalendarDates(end, date) < 0 &&
    compareCalendarDates(date, addDays(end, 2)) <= 0
    ? end
    : undefined;
}

function overlaps(left: Period, right: Period): boolean {
  const order = compareCalendarDates(left.start, right.start);
  if (order === 0) {
    return true;
  }
  const [earlier, later] = order < 0 ? [left, right] : [right, left];
  return (
    earlier.end !== undefined &&
    compareCalendarDates(earlier.end, later.start) >= 0
  );
}

export function checkPeriodOverlap<C extends Period, P extends Period>(
  candidate: C,
  others: readonly P[],
): PeriodOverlap<C, P> {
  const conflicts = others.filter((other) => overlaps(candidate, other));
  return conflicts.length === 0
    ? { kind: "accepted", period: candidate }
    : { kind: "conflict", conflicts };
}
