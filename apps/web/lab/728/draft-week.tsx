import { addDays, type CalendarDate, formatCalendarDate } from "@bloom/domain";
import { cn } from "cn";
import { useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { expectedStrip } from "../../src/app/marks-link.tsx";
import { dayText } from "../../src/app/month.tsx";
import { ShippedToday } from "../710/shipped-today.tsx";
import type { Scene } from "../710/story.ts";

export type TodayMark = "line" | "word";

interface WeekProps {
  readonly scene: Scene;
  readonly todayMark: TodayMark;
}

export function DraftWeekToday(props: WeekProps) {
  return (
    <>
      <ShippedToday scene={props.scene} />
      <PlacedStrip {...props} />
    </>
  );
}

function PlacedStrip({ scene, todayMark }: WeekProps) {
  const place = usePlaceOfShippedStrip();
  return (
    place &&
    createPortal(
      <WeekStrip
        today={scene.today}
        {...scene.expectedPeriod}
        todayMark={todayMark}
      />,
      place,
    )
  );
}

function usePlaceOfShippedStrip() {
  const [place, setPlace] = useState<HTMLElement>();
  useLayoutEffect(() => {
    const replace = () => {
      const shipped = document.querySelector<HTMLElement>(
        "ol[aria-label='This week']:not([data-draft])",
      );
      if (!shipped || shipped.hidden) return;
      const added = document.createElement("div");
      added.className = "self-stretch";
      shipped.hidden = true;
      shipped.style.display = "none";
      shipped.after(added);
      setPlace(added);
    };
    const changes = new MutationObserver(replace);
    changes.observe(document.body, { childList: true, subtree: true });
    replace();
    return () => {
      changes.disconnect();
    };
  }, []);
  return place;
}

function WeekStrip({
  today,
  start,
  end,
  todayMark,
}: {
  readonly today: CalendarDate;
  readonly start: CalendarDate;
  readonly end: CalendarDate;
  readonly todayMark: TodayMark;
}) {
  const week = [0, 1, 2, 3, 4, 5, 6].map((days) => addDays(today, days));
  return (
    <ol
      data-draft
      aria-label="This week"
      className="mt-4 grid grid-cols-7 rounded-2xl bg-card/70 px-2 py-2.5"
    >
      {week.map((day) => {
        const isToday = day === today;
        const isExpected = start <= day && day <= end;
        return (
          <li key={day} className="flex flex-col gap-1.5">
            <span
              aria-hidden="true"
              className={cn(
                "text-center text-3xs font-extrabold text-muted-foreground",
                isToday && todayMark === "word" && "text-card-foreground",
              )}
            >
              {isToday && todayMark === "word"
                ? "Today"
                : formatCalendarDate(day, { weekday: "narrow" })}
            </span>
            <span
              className={cn(
                "relative flex h-8 items-center justify-center font-black",
                isExpected && "text-accent-foreground",
                isExpected && expectedStrip,
                isExpected && "border-x-0",
                day === start && "rounded-l-full border-l",
                day === end && "rounded-r-full border-r",
              )}
            >
              {isToday && todayMark === "line" && (
                <span className="absolute bottom-0.75 h-0.75 w-4 rounded-full bg-foreground" />
              )}
              <span
                aria-hidden="true"
                className={cn("relative", isToday && "text-card-foreground")}
              >
                {formatCalendarDate(day, { day: "numeric" })}
              </span>
              <span className="sr-only">
                {dayText(day, isToday, false)}
                {isExpected && ", period expected"}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
