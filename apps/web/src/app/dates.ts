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
