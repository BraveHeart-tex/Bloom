import { webRoutes } from "@bloom/contracts/web-routes";
import { calendarMonth } from "@bloom/domain";
import { cn } from "cn";
import type { ReactNode } from "react";
import { LoggedIcon, SpottingIcon } from "#ui/icons";
import {
  Band,
  dayText,
  MonthName,
  MonthTurns,
  recordedDays,
  WeekdayLetters,
} from "../../src/app/month.tsx";
import { accountWith } from "../fixtures.ts";
import { ShellFrame } from "../shell-frame.tsx";
import type { CalendarState } from "./accounts.ts";

export interface DayLook {
  readonly grid: string;
  readonly day: string;
  readonly band: string;
  readonly today: string;
  readonly number: string;
  readonly markers: string;
  readonly markersOnFill?: string;
  readonly weekLine?: string;
}

const doNothing = () => undefined;

export function DraftCalendar({
  state,
  look,
}: {
  readonly state: CalendarState;
  readonly look: DayLook;
}) {
  return (
    <ShellFrame account={accountWith(state)} path={webRoutes.calendar}>
      <div className="-mr-2 -mb-1 flex h-14 items-center gap-2.5 self-stretch">
        <h1 id="calendar-month" className="flex-1">
          <MonthName shown={state.today} yearClassName="font-extrabold" />
        </h1>
        <MonthTurns
          shown={state.today}
          onTurn={doNothing}
          className="bg-card text-card-foreground shadow-control"
        />
      </div>
      <div className="-mx-2.5 flex flex-col gap-2 self-stretch rounded-3xl bg-card px-2.5 pt-3.5 pb-2 text-card-foreground shadow-card">
        <WeekdayLetters />
        <DraftDays state={state} look={look} />
      </div>
      <DraftKey />
    </ShellFrame>
  );
}

function DraftDays({
  state: { today, periods, logged },
  look,
}: {
  readonly state: CalendarState;
  readonly look: DayLook;
}) {
  const { days, blanks } = calendarMonth(today);
  const recorded = recordedDays(days, periods);
  return (
    <ol
      className={cn("grid grid-cols-7", look.grid)}
      aria-labelledby="calendar-month"
    >
      {days.map((date, index) => {
        const column = (blanks + index) % 7;
        const isToday = date === today;
        const isRecorded = recorded[index] === true;
        const { hasSpotting = false, hasOther = false } =
          logged.find((day) => day.date === date) ?? {};
        return (
          <li
            key={date}
            className="relative"
            style={index === 0 ? { gridColumnStart: blanks + 1 } : undefined}
          >
            {look.weekLine !== undefined && column === 0 && index > 0 && (
              <span
                aria-hidden="true"
                className={cn("absolute left-0 h-px bg-border", look.weekLine)}
                style={{ width: "700%" }}
              />
            )}
            <button
              type="button"
              className={cn(
                "relative flex w-full flex-col items-center text-lg font-extrabold focus-visible:z-10",
                look.day,
                (isRecorded || isToday) && "font-black text-primary-foreground",
              )}
            >
              <Band
                days={recorded}
                index={index}
                column={column}
                className={cn("bg-primary", look.band)}
              />
              {isToday && (
                <span
                  className={cn(
                    "absolute left-1/2 -translate-x-1/2 rounded-full bg-foreground",
                    look.today,
                  )}
                />
              )}
              <DayNumber className={look.number}>{index + 1}</DayNumber>
              <span className="sr-only">
                {dayText(date, isToday, isRecorded)}
                {hasSpotting && ", spotting"}
                {hasOther && ", logged"}
              </span>
              <span
                aria-hidden="true"
                className={cn(
                  "relative flex items-center justify-center gap-0.75",
                  look.markers,
                  (isRecorded || isToday) && look.markersOnFill,
                )}
              >
                {hasSpotting && <SpottingIcon />}
                {hasOther && <LoggedIcon />}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function DayNumber({
  className,
  children,
}: {
  readonly className: string;
  readonly children: ReactNode;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn("relative flex items-center", className)}
    >
      {children}
    </span>
  );
}

const markers = [
  { name: "Period", drawing: <Swatch className="w-7.5 bg-primary" /> },
  { name: "Spotting", drawing: <SpottingIcon /> },
  { name: "Logged", drawing: <LoggedIcon /> },
  { name: "Today", drawing: <Swatch className="w-5 bg-foreground" /> },
];

function Swatch({ className }: { readonly className: string }) {
  return <span className={cn("h-5 rounded-full", className)} />;
}

function DraftKey() {
  return (
    <section
      className="-mx-2.5 self-stretch rounded-2xl bg-card px-4.5 py-4 text-card-foreground shadow-card"
      aria-labelledby="calendar-key"
    >
      <h2 id="calendar-key" className="mb-3 text-md font-black">
        Key
      </h2>
      <ul className="grid grid-cols-2 gap-x-2.5 gap-y-3">
        {markers.map(({ name, drawing }) => (
          <li
            key={name}
            className="flex items-center gap-2.5 text-sm font-bold"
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
