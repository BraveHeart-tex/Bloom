import { addDays, formatCalendarDate } from "@bloom/domain";
import type { CalendarDate } from "@bloom/domain";
import { useSyncExternalStore } from "react";
import type { AccountSession } from "../local";

function whenShown(listener: () => void) {
  document.addEventListener("visibilitychange", listener);
  return () => {
    document.removeEventListener("visibilitychange", listener);
  };
}

export const useToday = ({ today }: Pick<AccountSession, "today">) =>
  useSyncExternalStore(whenShown, today);

export type MonthStyle = "long" | "short";

export const weekdayDate = (date: CalendarDate, month: MonthStyle = "long") =>
  formatCalendarDate(date, { weekday: "long", month, day: "numeric" });

export const monthDay = (date: CalendarDate, month: MonthStyle = "long") =>
  formatCalendarDate(date, { month, day: "numeric" });

export function dateRange(
  start: CalendarDate,
  end: CalendarDate,
  month?: MonthStyle,
): string {
  if (start === end) return monthDay(start, month);
  const isOneMonth = start.slice(0, 7) === end.slice(0, 7);
  const last = isOneMonth
    ? formatCalendarDate(end, { day: "numeric" })
    : monthDay(end, month);
  return `${monthDay(start, month)} to ${last}`;
}

export const yearUnlessCurrent = (date: CalendarDate, today: CalendarDate) =>
  date.slice(0, 4) === today.slice(0, 4) ? {} : { year: "numeric" as const };

export const dateText = (date: CalendarDate, today: CalendarDate) =>
  formatCalendarDate(date, {
    month: "short",
    day: "numeric",
    ...yearUnlessCurrent(date, today),
  });

export const dayUnit = (days: number) => (days === 1 ? "day" : "days");

export const daysText = (days: number) => `${String(days)} ${dayUnit(days)}`;

export function usualLastDay(
  start: CalendarDate,
  days: number | undefined,
  today: CalendarDate,
) {
  const end = days === undefined ? undefined : addDays(start, days - 1);
  return end && end >= today ? end : undefined;
}
