import { calendarMonth } from "@bloom/domain";
import type { CalendarDate } from "@bloom/domain";
import { cn } from "cn";
import { useCallback, useRef, useState } from "react";
import { LoggedIcon, SpottingIcon } from "#ui/icons";
import type {
  AccountSession,
  LoggedDay,
  LoggedDays,
  PeriodHistory,
  QueryResult,
} from "../local";
import { FailureMessage } from "./access-screens.tsx";
import { useToday } from "./dates.ts";
import { DayDetailDrawer } from "./day-detail.tsx";
import {
  Band,
  dayText,
  Disc,
  MonthName,
  MonthTurns,
  recordedDays,
  WeekdayLetters,
} from "./month.tsx";
import { useProjection } from "./use-projection.ts";

export function Calendar({ account }: { readonly account: AccountSession }) {
  const today = useToday(account);
  const history = useProjection(account.observePeriods);
  switch (history.kind) {
    case "loading":
    case "fenced":
      return null;
    case "storage-failed":
      return <FailureMessage failure="storage-failed" />;
    case "read":
      return (
        <PeriodCalendar
          key={account.accountId}
          account={account}
          today={today}
          periods={history.value.periods}
        />
      );
  }
}

interface PeriodCalendarProps {
  readonly today: CalendarDate;
  readonly periods: PeriodHistory["periods"];
}

function PeriodCalendar({
  account,
  today,
  periods,
}: PeriodCalendarProps & { readonly account: AccountSession }) {
  const [shown, setShown] = useState(today);
  const [isOpen, setIsOpen] = useState(false);
  const [{ day, opening }, setOpened] = useState({ day: today, opening: 0 });
  const returnTo = useRef<HTMLButtonElement>(null);
  const logged = useLoggedDays(account, shown);
  if (logged.kind === "fenced") return null;
  if (logged.kind === "storage-failed")
    return <FailureMessage failure="storage-failed" />;
  return (
    <>
      <div className="-mr-2 -mb-1 flex min-h-14 flex-wrap items-center gap-2.5 self-stretch">
        <h1
          id="calendar-month"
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
        <MonthDays
          shown={shown}
          today={today}
          periods={periods}
          logged={logged.kind === "read" ? logged.value.days : []}
          onOpen={(date, opener) => {
            returnTo.current = opener;
            setOpened({ day: date, opening: opening + 1 });
            setIsOpen(true);
          }}
        />
      </div>
      <Key />
      <DayDetailDrawer
        isOpen={isOpen}
        opening={opening}
        onClose={() => {
          setIsOpen(false);
        }}
        finalFocus={returnTo}
        account={account}
        periods={periods}
        day={day}
      />
    </>
  );
}

function useLoggedDays(account: AccountSession, shown: CalendarDate) {
  const { days } = calendarMonth(shown);
  const [from = shown] = days;
  const to = days.at(-1) ?? shown;
  const observe = useCallback(
    (listener: (result: QueryResult<LoggedDays>) => void) =>
      account.observeLoggedDays(listener, { from, to }),
    [account, from, to],
  );
  return useProjection(observe);
}

function MonthDays({
  shown,
  today,
  periods,
  logged,
  onOpen,
}: PeriodCalendarProps & {
  readonly shown: CalendarDate;
  readonly logged: readonly LoggedDay[];
  readonly onOpen: (date: CalendarDate, opener: HTMLButtonElement) => void;
}) {
  const { days, blanks } = calendarMonth(shown);
  const recorded = recordedDays(days, periods);
  return (
    <ol
      className="grid grid-cols-7 gap-y-3.5 pb-2"
      aria-labelledby="calendar-month"
    >
      {days.map((date, index) => {
        const isToday = date === today;
        const isRecorded = recorded[index] === true;
        const { hasSpotting = false, hasOther = false } =
          logged.find((day) => day.date === date) ?? {};
        return (
          <li
            key={date}
            style={index === 0 ? { gridColumnStart: blanks + 1 } : undefined}
          >
            <button
              type="button"
              className={cn(
                "relative flex h-12 w-full flex-col items-center text-lg font-extrabold focus-visible:z-10",
                (isRecorded || isToday) && "font-black text-primary-foreground",
              )}
              onClick={({ currentTarget }) => {
                onOpen(date, currentTarget);
              }}
            >
              <Band
                days={recorded}
                index={index}
                column={(blanks + index) % 7}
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
                {dayText(date, isToday, isRecorded)}
                {hasSpotting && ", spotting"}
                {hasOther && ", logged"}
              </span>
              <span
                aria-hidden="true"
                className="relative mt-0.5 flex h-3.5 items-center justify-center gap-0.75"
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

const markers = [
  { name: "Period", drawing: <Swatch className="w-7.5 bg-primary" /> },
  { name: "Spotting", drawing: <SpottingIcon /> },
  { name: "Logged", drawing: <LoggedIcon /> },
  { name: "Today", drawing: <Swatch className="w-5 bg-foreground" /> },
];

function Swatch({ className }: { readonly className: string }) {
  return <span className={cn("h-5 rounded-full", className)} />;
}

function Key() {
  return (
    <section
      className="-mx-2.5 self-stretch rounded-2xl bg-card px-4.5 py-4 text-card-foreground shadow-card"
      aria-labelledby="calendar-key"
    >
      <h2 id="calendar-key" className="mb-3 text-md font-black">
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
