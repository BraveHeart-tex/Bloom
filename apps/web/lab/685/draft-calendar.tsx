import { calendarMonth } from "@bloom/domain";
import type { CalendarDate } from "@bloom/domain";
import { cn } from "cn";
import { type ReactNode, useState } from "react";
import { Button } from "#ui/button";
import { Companion } from "#ui/companion";
import { Drawer, DrawerContent, DrawerTitle } from "#ui/drawer";
import { PossibleSpottingIcon } from "#ui/icons";
import { monthDay, weekdayDate } from "../../src/app/dates.ts";
import { calendarMarks } from "../../src/app/marks-link.tsx";
import { dayText } from "../../src/app/month.tsx";
import { DraftMonth } from "../632/draft-month.tsx";
import {
  EstimateMark,
  LogMark,
  SelectedMark,
  TodayLine,
} from "../632/marks.tsx";
import { accountWith } from "../fixtures.ts";
import { useTaps } from "../use-taps.ts";
import { cycle, type MarkLook, type Month } from "./ovulation.ts";

const none: readonly string[] = [];
const openMarks = ["What do the marks mean?"];
const { period, around, could, may, headsUp, logs } = cycle;

const butterHatching =
  "repeating-linear-gradient(135deg, color-mix(in srgb, var(--butter-foreground) 34%, transparent) 0 2px, transparent 2px 6px)";

function SunMark({ className }: { readonly className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={cn("size-3.5 shrink-0 text-butter-foreground", className)}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
    >
      <circle cx="12" cy="12" r="4.5" />
      <path d="M12 1.8v2.4M12 19.8v2.4M1.8 12h2.4M19.8 12h2.4M4.8 4.8l1.7 1.7M17.5 17.5l1.7 1.7M4.8 19.2l1.7-1.7M17.5 6.5l1.7-1.7" />
    </svg>
  );
}

function ButterBand({ className }: { readonly className: string }) {
  return (
    <span
      aria-hidden="true"
      style={{ backgroundImage: butterHatching }}
      className={cn(
        "rounded-full border-2 border-dashed border-butter-foreground bg-butter",
        className,
      )}
    />
  );
}

const DashedLine = ({ className }: { readonly className?: string }) => (
  <span
    aria-hidden="true"
    className={cn(
      "border-t-2 border-dashed border-butter-foreground",
      className,
    )}
  />
);

const isOvulation = (look: MarkLook, day: CalendarDate, today: CalendarDate) =>
  day >= today &&
  (look === "one day" ? day === around : day >= could.from && day <= could.to);

export function DraftCalendar({
  month,
  look,
  isKeyOpen = false,
}: {
  readonly month: Month;
  readonly look: MarkLook;
  readonly isKeyOpen?: boolean;
}) {
  useTaps(isKeyOpen ? openMarks : none);
  const { today } = month;
  const [account] = useState(() => accountWith({ today, periods: [period] }));
  const [selected, setSelected] = useState(month.selected ?? today);
  const { days, blanks } = calendarMonth(today);
  const mayStart = days.map((day) => day >= may.from && day <= may.to);
  const ovulation = days.map((day) => isOvulation(look, day, today));
  return (
    <DraftMonth
      account={account}
      shown={today}
      below={
        <>
          <DayCard
            day={selected}
            today={today}
            isPossible={isOvulation(look, selected, today)}
          />
          <Marks look={look} />
        </>
      }
    >
      <ol
        className="grid grid-cols-7 gap-y-3.5 pb-2"
        aria-labelledby="draft-month"
      >
        {days.map((day, index) => {
          const column = (blanks + index) % 7;
          const isToday = day === today;
          const isSelected = day === selected;
          const isPossible = ovulation[index] === true;
          const isOnBand =
            mayStart[index] === true || (look === "band" && isPossible);
          return (
            <li
              key={day}
              className="relative"
              style={index === 0 ? { gridColumnStart: blanks + 1 } : undefined}
            >
              <WeekRun days={mayStart} index={index} column={column}>
                <EstimateMark className="block h-8" />
              </WeekRun>
              {look === "band" && (
                <WeekRun days={ovulation} index={index} column={column}>
                  <ButterBand className="block h-8" />
                </WeekRun>
              )}
              {look === "line" && (
                <WeekRun days={ovulation} index={index} column={column}>
                  <DashedLine className="mx-2.5 mt-10 block" />
                </WeekRun>
              )}
              <button
                type="button"
                aria-pressed={isSelected}
                onClick={() => {
                  setSelected(day);
                }}
                className={cn(
                  "relative flex h-12 w-full flex-col items-center text-lg font-extrabold focus-visible:z-10",
                  isToday && "font-black",
                  isSelected && "font-black text-primary-foreground",
                )}
              >
                {isSelected && (
                  <SelectedMark isOnPeriod={false} isOnBand={isOnBand} />
                )}
                {isToday && !isSelected && <TodayLine isOnPeriod={false} />}
                <span
                  aria-hidden="true"
                  className="relative flex h-8 items-center"
                >
                  {index + 1}
                </span>
                <span className="sr-only">
                  {dayText(day, isToday, false)}
                  {mayStart[index] && ", period may start"}
                  {isPossible && ", ovulation possible"}
                  {headsUp.includes(day) && ", spotting possible"}
                  {logs.includes(day) && ", logged"}
                </span>
                <span
                  aria-hidden="true"
                  className={cn(
                    "relative mt-0.5 flex h-3.5 items-center justify-center gap-0.75",
                    look === "line" && isPossible && "bg-card has-[>*]:px-1",
                  )}
                >
                  {isPossible && day === around && <SunMark />}
                  {headsUp.includes(day) && <PossibleSpottingIcon />}
                  {logs.includes(day) && <LogMark />}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </DraftMonth>
  );
}

function WeekRun({
  days,
  index,
  column,
  children,
}: {
  readonly days: readonly boolean[];
  readonly index: number;
  readonly column: number;
  readonly children: ReactNode;
}) {
  if (!days[index] || (column > 0 && days[index - 1])) return null;
  const week = days.slice(index, index + 7 - column);
  const end = week.indexOf(false);
  const length = end === -1 ? week.length : end;
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute top-0 left-0"
      style={{ width: `${String(length * 100)}%` }}
    >
      {children}
    </span>
  );
}

function Possible() {
  return (
    <div className="flex items-start gap-2.5 text-sm leading-[1.45] text-muted-foreground">
      <SunMark className="mt-0.75" />
      <div>
        <p className="font-extrabold">Ovulation possible</p>
        <p>
          Around Dec{"\u00a0"}11, but it could be Dec{"\u00a0"}5 to 19.
        </p>
        <p>Don’t use this to prevent pregnancy.</p>
      </div>
    </div>
  );
}

function DayCard({
  day,
  today,
  isPossible,
}: {
  readonly day: CalendarDate;
  readonly today: CalendarDate;
  readonly isPossible: boolean;
}) {
  if (day <= today)
    return (
      <section
        aria-labelledby="selected-day"
        className="-mx-2.5 flex items-center gap-3 self-stretch rounded-2xl bg-card py-3 pr-4.5 pl-3 text-card-foreground shadow-card"
      >
        <Companion pose="waving" className="size-28 shrink-0" />
        <div className="flex flex-1 flex-col items-start gap-2.5">
          <h2 id="selected-day" className="text-xl leading-[1.3] font-black">
            {day === today ? "Nothing logged today" : "Nothing logged"}
          </h2>
          {isPossible && <Possible />}
          <Button size="compact" className="px-5 font-black">
            {day === today ? "Log today" : `Log ${monthDay(day)}`}
          </Button>
        </div>
      </section>
    );
  return (
    <section
      aria-labelledby="selected-day"
      className="-mx-2.5 flex flex-col gap-1.5 self-stretch rounded-2xl bg-card px-4.5 pt-1.5 pb-3.5 text-card-foreground shadow-card"
    >
      <h2
        id="selected-day"
        className="flex min-h-11 items-center text-xl font-black"
      >
        {weekdayDate(day, "short")}
      </h2>
      {isPossible && <Possible />}
      <p className="text-sm leading-[1.45] text-muted-foreground">
        You can log this day from {monthDay(day)}.
      </p>
    </section>
  );
}

const ovulationMark: Record<MarkLook, ReactNode> = {
  line: (
    <span className="flex w-6 flex-col items-center gap-0.5">
      <SunMark />
      <DashedLine className="w-full" />
    </span>
  ),
  band: <ButterBand className="h-4 w-6" />,
  "one day": <SunMark />,
};

function Marks({ look }: { readonly look: MarkLook }) {
  const [isOpen, setIsOpen] = useState(false);
  const marks = [
    { name: "Period may start", drawing: <EstimateMark className="h-4 w-6" /> },
    { name: "Ovulation possible", drawing: ovulationMark[look] },
    calendarMarks.possibleSpotting,
    calendarMarks.logged,
  ];
  return (
    <>
      <Button
        variant="link"
        size="compact"
        className="self-center font-black underline"
        onClick={() => {
          setIsOpen(true);
        }}
      >
        What do the marks mean?
      </Button>
      <Drawer open={isOpen} onOpenChange={setIsOpen}>
        <DrawerContent className="gap-4 px-6 pt-5 pb-[max(1.25rem,var(--inset-bottom))]">
          <div className="flex items-center justify-between gap-3">
            <DrawerTitle>Marks in December</DrawerTitle>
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
          <ul className="grid grid-cols-2 gap-x-2.5 gap-y-3">
            {marks.map(({ name, drawing }) => (
              <li
                key={name}
                className="flex items-center gap-2.5 text-md font-bold"
              >
                <span
                  aria-hidden="true"
                  className="flex w-6 shrink-0 justify-center"
                >
                  {drawing}
                </span>
                {name}
              </li>
            ))}
          </ul>
          <p className="pb-2 text-sm leading-[1.45] text-muted-foreground">
            Ovulation can fall on other days too, so don’t use these dates to
            prevent pregnancy.
          </p>
        </DrawerContent>
      </Drawer>
    </>
  );
}
