import { webRoutes } from "@bloom/contracts/web-routes";
import type { CalendarDate } from "@bloom/domain";
import { useLayoutEffect, useRef } from "react";
import { useLocation } from "react-router";
import type { AccountSession } from "../local";
import type { History } from "./history.ts";

const tabPaths: readonly string[] = [
  webRoutes.today,
  webRoutes.calendar,
  webRoutes.insights,
];

function scrollPageTo(top: number) {
  document.documentElement.scrollTop = top;
}

export function useTabPlaces(
  { today }: AccountSession,
  { setShown }: Pick<History, "setShown">,
) {
  const { pathname } = useLocation();
  const scrolled = useRef(new Map<string, number>());
  const calendarLeftOn = useRef<CalendarDate>(undefined);
  const isCalendar = pathname === webRoutes.calendar;

  useLayoutEffect(() => {
    window.history.scrollRestoration = "manual";
  }, []);

  useLayoutEffect(() => {
    const places = scrolled.current;
    if (isCalendar && calendarLeftOn.current !== today()) {
      places.delete(pathname);
      setShown(today());
    }
    scrollPageTo(places.get(pathname) ?? 0);
    const keepPlace = () => {
      if (tabPaths.includes(pathname))
        places.set(pathname, document.documentElement.scrollTop);
    };
    document.addEventListener("scroll", keepPlace);
    return () => {
      document.removeEventListener("scroll", keepPlace);
      if (isCalendar) calendarLeftOn.current = today();
    };
  }, [pathname, isCalendar, today, setShown]);

  return {
    returnToStart: () => {
      scrollPageTo(0);
      if (isCalendar) setShown(today());
    },
  };
}
