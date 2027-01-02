import { webRoutes } from "@bloom/contracts/web-routes";
import { calendarMonth, formatCalendarDate } from "@bloom/domain";
import type { CalendarDate } from "@bloom/domain";
import { cn } from "cn";
import { type ReactNode, useState } from "react";
import { Button } from "#ui/button";
import { SpottingIcon } from "#ui/icons";
import { Band } from "../632/band.tsx";
import { LogMark } from "../632/marks.tsx";
import {
  dayText,
  MonthName,
  MonthTurns,
  recordedDays,
  WeekdayLetters,
} from "../../src/app/month.tsx";
import { Disc } from "../disc.tsx";
import { date } from "../fixtures.ts";
import { ShellFrame } from "../shell-frame.tsx";
import { gapOutline, GapSwatch } from "../../src/app/gap-swatch.tsx";
import { account, periods, type Stretch, today } from "./stretches.ts";

const spotting = [date("2026-11-12"), date("2026-12-10")];
const otherLogs = [date("2026-11-19"), date("2026-12-10"), date("2026-12-17")];

export function DraftCalendar({
  month,
  marked = [],
  children,
}: {
  readonly month: string;
  readonly marked?: readonly Stretch[];
  readonly children?: ReactNode;
}) {
  const [shown, setShown] = useState(date(`${month}-01`));
  return (
    <ShellFrame account={account} path={webRoutes.calendar}>
      <div className="-mr-2 -mb-1 flex min-h-14 flex-wrap items-center gap-2.5 self-stretch">
        <h1
          id="draft-month"
          className="flex-auto narrow:text-4xl"
          aria-live="polite"
          aria-atomic="true"
        >
          <MonthName shown={shown} yearClassName="font-extrabold" />
        </h1>
        <div className="ml-auto flex gap-2.5">
          <MonthTurns
            shown={shown}
            onTurn={setShown}
            className="bg-card text-card-foreground shadow-control"
          />
        </div>
      </div>
      <div className="-mx-2.5 flex flex-col gap-2 self-stretch rounded-3xl bg-card px-[clamp(0px,(100%+1.25rem-308px)/2,0.625rem)] pt-3.5 pb-2 text-card-foreground shadow-card">
        <WeekdayLetters />
        <Days shown={shown} marked={marked} />
      </div>
      {offersMark(shown, marked) && (
        <div className="flex flex-col items-center self-stretch text-center">
          <p className="text-md font-semibold text-muted-foreground">
            No period recorded in {formatCalendarDate(shown, { month: "long" })}
            .
          </p>
          <Button
            variant="link"
            size="compact"
            className="font-black underline"
          >
            Don’t remember the dates?
          </Button>
        </div>
      )}
      <Key />
      {children}
    </ShellFrame>
  );
}

const isMarked = (day: CalendarDate, marked: readonly Stretch[]) =>
  marked.some(({ from, to }) => (!from || from <= day) && day <= to);

function offersMark(shown: CalendarDate, marked: readonly Stretch[]) {
  const { days } = calendarMonth(shown);
  return (
    shown.slice(0, 7) < today.slice(0, 7) &&
    !recordedDays(days, periods).includes(true) &&
    !days.some((day) => isMarked(day, marked))
  );
}

function Days({
  shown,
  marked,
}: {
  readonly shown: CalendarDate;
  readonly marked: readonly Stretch[];
}) {
  const { days, blanks } = calendarMonth(shown);
  const recorded = recordedDays(days, periods);
  const inGap = days.map((day) => isMarked(day, marked));
  return (
    <ol
      className="grid grid-cols-7 gap-y-3.5 pb-2"
      aria-labelledby="draft-month"
    >
      {days.map((day, index) => {
        const column = (blanks + index) % 7;
        const isToday = day === today;
        const isRecorded = recorded[index] === true;
        const isIncomplete = inGap[index] === true;
        const isStretchStart = isIncomplete && !inGap[index - 1];
        const isRowStart = isIncomplete && (isStretchStart || column === 0);
        const rest = inGap.slice(index, index + 7 - column);
        const stop = rest.indexOf(false);
        const length = stop === -1 ? rest.length : stop;
        const hasSpotting = spotting.includes(day);
        const hasOther = otherLogs.includes(day);
        return (
          <li
            key={day}
            className="relative"
            style={index === 0 ? { gridColumnStart: blanks + 1 } : undefined}
          >
            {isRowStart && (
              <span
                aria-hidden="true"
                className={cn(
                  "pointer-events-none absolute top-0 left-0 h-8 rounded-full",
                  gapOutline,
                )}
                style={{ width: `${String(length * 100)}%` }}
              />
            )}
            <button
              type="button"
              className={cn(
                "relative flex h-12 w-full flex-col items-center text-lg font-extrabold focus-visible:z-10",
                (isRecorded || isToday) && "font-black text-primary-foreground",
              )}
            >
              <Band
                days={recorded}
                index={index}
                column={column}
                className="inset-y-auto top-0 h-8 bg-primary"
              />
              {isToday && <Disc className="top-0 size-8 bg-foreground" />}
              <span
                aria-hidden="true"
                className="relative flex h-8 items-center"
              >
                {index + 1}
              </span>
              <span className="sr-only">
                {dayText(day, isToday, isRecorded)}
                {isIncomplete && ", incomplete history"}
                {hasSpotting && ", spotting"}
                {hasOther && ", logged"}
              </span>
              <span
                aria-hidden="true"
                className="relative mt-0.5 flex h-3.5 items-center justify-center gap-0.75"
              >
                {isStretchStart && (
                  <span className="text-xs leading-none font-black text-muted-foreground">
                    ?
                  </span>
                )}
                {hasSpotting && <SpottingIcon />}
                {hasOther && <LogMark />}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

const swatch = "h-5 rounded-full";

const markers = [
  {
    name: "Period",
    drawing: <span className={cn(swatch, "w-7.5 bg-primary")} />,
  },
  { name: "Incomplete", drawing: <GapSwatch /> },
  { name: "Spotting", drawing: <SpottingIcon /> },
  { name: "Logged", drawing: <LogMark /> },
  {
    name: "Today",
    drawing: <span className={cn(swatch, "w-5 bg-foreground")} />,
  },
];

function Key() {
  return (
    <section
      className="-mx-2.5 self-stretch rounded-2xl bg-card px-4.5 py-4 text-card-foreground shadow-card"
      aria-labelledby="draft-key"
    >
      <h2 id="draft-key" className="mb-3 text-md font-black">
        Key
      </h2>
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(8.25rem,1fr))] gap-x-2.5 gap-y-3">
        {markers.map(({ name, drawing }) => (
          <li
            key={name}
            className="flex items-center gap-2.5 text-base font-bold"
          >
            <span aria-hidden="true" className="flex w-7.5 justify-center">
              {drawing}
            </span>
            {name}
          </li>
        ))}
      </ul>
    </section>
  );
}
