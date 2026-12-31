import { addDays, formatCalendarDate } from "@bloom/domain";
import type { CalendarDate } from "@bloom/domain";
import { cn } from "cn";
import { useId, useRef, useState } from "react";
import { Button } from "#ui/button";
import { Drawer, DrawerContent, DrawerTitle } from "#ui/drawer";
import { InfoIcon } from "#ui/icons";
import { dateRange } from "./dates.ts";
import { type PossibleStartEstimate, explanationOf } from "./estimate-copy.ts";
import { dayText } from "./month.tsx";

const how = "How this is estimated";

export function PossibleStart({
  today,
  possibleStart: { estimate, basis },
}: {
  readonly today: CalendarDate;
  readonly possibleStart: PossibleStartEstimate;
}) {
  const id = useId();
  const info = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <h1
        aria-labelledby={`${id}-words ${id}-dates`}
        className="self-center leading-[1.05]"
      >
        <span className="mb-1.5 flex items-center justify-center text-lg font-extrabold tracking-normal text-muted-foreground">
          <span id={`${id}-words`}>
            Your period may start
            {basis.kind === "set-cycle-length" && " around"}
          </span>
          <button
            ref={info}
            type="button"
            aria-label={how}
            className="-my-2.5 -mr-3 flex size-11 shrink-0 items-center justify-center text-accent-foreground"
            onClick={() => {
              setIsOpen(true);
            }}
          >
            <span className="flex size-6 items-center justify-center rounded-full bg-card">
              <InfoIcon />
            </span>
          </button>
        </span>{" "}
        <span id={`${id}-dates`} className="block text-6xl narrow:text-5xl">
          {dateRange(estimate.first, estimate.last)}
        </span>
      </h1>
      <WeekStrip today={today} {...estimate} />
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
    </>
  );
}

function WeekStrip({
  today,
  first,
  last,
}: PossibleStartEstimate["estimate"] & { readonly today: CalendarDate }) {
  if (first > addDays(today, 6)) return null;
  const week = [0, 1, 2, 3, 4, 5, 6].map((days) => addDays(today, days));
  return (
    <ol
      aria-label="This week"
      className="mt-1.5 grid grid-cols-7 self-stretch rounded-2xl bg-card/70 px-2 py-2.5"
    >
      {week.map((day) => {
        const isToday = day === today;
        const isPossible = first <= day && day <= last;
        return (
          <li key={day} className="flex flex-col gap-1.5">
            <span
              aria-hidden="true"
              className="text-center text-3xs font-extrabold text-muted-foreground"
            >
              {formatCalendarDate(day, { weekday: "narrow" })}
            </span>
            <span
              className={cn(
                "flex h-10 items-center justify-center font-black",
                isPossible &&
                  "border-y-2 border-dashed border-primary bg-accent bg-[repeating-linear-gradient(135deg,color-mix(in_srgb,var(--primary)_34%,transparent)_0_2px,transparent_2px_6px)]",
                day === first && "rounded-l-full border-l-2",
                day === last && "rounded-r-full border-r-2",
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  isToday &&
                    "flex items-center justify-center rounded-full bg-foreground text-card",
                  isToday && (isPossible ? "size-7" : "size-10"),
                )}
              >
                {formatCalendarDate(day, { day: "numeric" })}
              </span>
              <span className="sr-only">
                {dayText(day, isToday, false)}
                {isPossible && ", period may start"}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
