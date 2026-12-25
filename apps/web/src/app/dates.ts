import { formatCalendarDate } from "@bloom/domain";
import type { CalendarDate } from "@bloom/domain";
import { useSyncExternalStore } from "react";
import type { AccountSession } from "../local";

function whenShown(listener: () => void) {
  document.addEventListener("visibilitychange", listener);
  return () => {
    document.removeEventListener("visibilitychange", listener);
  };
}

export const useToday = ({ today }: AccountSession) =>
  useSyncExternalStore(whenShown, today);

export const weekdayDate = (date: CalendarDate) =>
  formatCalendarDate(date, { weekday: "long", month: "long", day: "numeric" });

export const monthDay = (date: CalendarDate) =>
  formatCalendarDate(date, { month: "long", day: "numeric" });

export function dateRange(start: CalendarDate, end: CalendarDate): string {
  if (start === end) return monthDay(start);
  const isOneMonth = start.slice(0, 7) === end.slice(0, 7);
  const last = isOneMonth
    ? formatCalendarDate(end, { day: "numeric" })
    : monthDay(end);
  return `${monthDay(start)} to ${last}`;
}
