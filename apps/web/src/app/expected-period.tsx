import { addDays, formatCalendarDate, inclusiveSpan } from "@bloom/domain";
import type { CalendarDate } from "@bloom/domain";
import { cn } from "cn";
import { useRef, useState } from "react";
import { Button } from "#ui/button";
import { Drawer, DrawerContent, DrawerTitle } from "#ui/drawer";
import { InfoIcon } from "#ui/icons";
import { linkClassName } from "./class-names.ts";
import { daysText, monthDay } from "./dates.ts";
import { type ExpectedPeriodEstimate, explanationOf } from "./estimate-copy.ts";
import { expectedStrip } from "./marks-link.tsx";
import { dayText } from "./month.tsx";

const how = "How this is estimated";

export function ExpectedPeriod({
  today,
  expectedPeriod: { estimate, basis },
}: {
  readonly today: CalendarDate;
  readonly expectedPeriod: ExpectedPeriodEstimate;
}) {
  const info = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const isLate = today > estimate.start;
  const days = isLate
    ? inclusiveSpan(estimate.start, today) - 1
    : inclusiveSpan(today, estimate.start) - 1;
  const explain = () => {
    setIsOpen(true);
  };
  return (
    <div className="flex flex-col items-center self-stretch">
      <h1 className="mb-2 text-6xl text-balance narrow:text-5xl">
        {isLate
          ? `Period ${daysText(days)} late`
          : days === 0
            ? "Period expected today"
            : `Period in ${daysText(days)}`}
      </h1>
      <div className="flex items-center text-lg font-extrabold text-muted-foreground">
        {days === 0 ? (
          <button
            ref={info}
            type="button"
            className={`${linkClassName} -my-2.5 text-base underline`}
            onClick={explain}
          >
            {how}
          </button>
        ) : (
          <>
            <p>
              {isLate ? "Expected" : "Around"} {monthDay(estimate.start)}
            </p>
            <button
              ref={info}
              type="button"
              aria-label={how}
              className="-my-2.5 -mr-3 flex size-11 shrink-0 items-center justify-center text-accent-foreground"
              onClick={explain}
            >
              <span className="flex size-6 items-center justify-center rounded-full bg-card">
                <InfoIcon />
              </span>
            </button>
          </>
        )}
      </div>
      {!isLate && <WeekStrip today={today} {...estimate} />}
      <Drawer open={isOpen} onOpenChange={setIsOpen}>
        <DrawerContent
          finalFocus={info}
          className="gap-4 px-6 pt-5 pb-[max(1.25rem,var(--inset-bottom))]"
        >
          <div className="flex items-center justify-between gap-3">
            <DrawerTitle>{how}</DrawerTitle>
            <Button
              variant="secondary"
              size="compact"
              className="px-5 font-black"
              onClick={() => {
                setIsOpen(false);
              }}
            >
              Done
            </Button>
          </div>
          <div className="flex flex-col gap-3 leading-[1.45]">
            {explanationOf(basis).map((text) => (
              <p key={text}>{text}</p>
            ))}
          </div>
        </DrawerContent>
      </Drawer>
    </div>
  );
}

function WeekStrip({
  today,
  start,
  end,
}: ExpectedPeriodEstimate["estimate"] & { readonly today: CalendarDate }) {
  if (start > addDays(today, 6)) return null;
  const week = [0, 1, 2, 3, 4, 5, 6].map((days) => addDays(today, days));
  return (
    <ol
      aria-label="This week"
      className="mt-4 grid grid-cols-7 self-stretch rounded-2xl bg-card/70 px-2 py-2.5"
    >
      {week.map((day) => {
        const isToday = day === today;
        const isExpected = start <= day && day <= end;
        return (
          <li key={day} className="flex flex-col gap-1.5">
            <span
              aria-hidden="true"
              className="text-center text-3xs font-extrabold text-muted-foreground"
            >
              {formatCalendarDate(day, { weekday: "narrow" })}
            </span>
            <span
              data-strip={isExpected ? "expected" : undefined}
              className={cn(
                "relative flex h-8 items-center justify-center font-black",
                isExpected && [
                  expectedStrip,
                  "border-x-0 text-accent-foreground",
                ],
                day === start && "rounded-l-full border-l",
                day === end && "rounded-r-full border-r",
              )}
            >
              {isToday && (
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
