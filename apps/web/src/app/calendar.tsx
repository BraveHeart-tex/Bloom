import { calendarMonth } from "@bloom/domain";
import type { CalendarDate, Period } from "@bloom/domain";
import { cn } from "cn";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { AccountSession } from "../local";
import { FailureMessage } from "./access-screens.tsx";
import { useToday } from "./dates.ts";
import { DayDetail } from "./day-detail.tsx";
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
          account={account}
          today={today}
          periods={history.value.periods}
        />
      );
  }
}

interface PeriodCalendarProps {
  readonly today: CalendarDate;
  readonly periods: readonly Period[];
}

function PeriodCalendar({
  account,
  today,
  periods,
}: PeriodCalendarProps & { readonly account: AccountSession }) {
  const [shown, setShown] = useState(today);
  const [opened, setOpened] = useState<CalendarDate>();
  const detail = useRef<HTMLDialogElement>(null);
  const returnTo = useRef<HTMLButtonElement>(null);
  return (
    <>
      <div className="-mr-2 -mb-1 flex h-14 items-center gap-2.5 self-stretch">
        <h1
          id="calendar-month"
          className="flex-1"
          aria-live="polite"
          aria-atomic="true"
        >
          <MonthName shown={shown} yearClassName="font-extrabold" />
        </h1>
        <MonthTurns
          shown={shown}
          onTurn={setShown}
          className="bg-card text-card-foreground shadow-control"
        />
      </div>
      <div className="-mx-2.5 flex flex-col gap-2 self-stretch rounded-3xl bg-card px-2.5 pt-3.5 pb-2 text-card-foreground shadow-card">
        <WeekdayLetters />
        <MonthDays
          shown={shown}
          today={today}
          periods={periods}
          onOpen={(date, opener) => {
            returnTo.current = opener;
            flushSync(() => {
              setOpened(date);
            });
            detail.current?.showModal();
            detail.current?.focus();
          }}
        />
      </div>
      <Key />
      <dialog
        ref={detail}
        tabIndex={-1}
        className="top-auto bottom-0 h-[calc(100dvh-var(--header-gap))] max-h-none w-full max-w-none flex-col overflow-y-auto overscroll-contain rounded-t-3xl bg-background pt-2 pb-[max(1.25rem,var(--inset-bottom))] text-foreground outline-none backdrop:bg-foreground/28 open:flex"
        aria-labelledby="day-detail-title"
        onClose={({ target, currentTarget }) => {
          if (target !== currentTarget) return;
          setOpened(undefined);
          returnTo.current?.focus();
        }}
      >
        {opened && (
          <DayDetail
            account={account}
            periods={periods}
            day={opened}
            onDone={() => detail.current?.close()}
          />
        )}
      </dialog>
    </>
  );
}

function MonthDays({
  shown,
  today,
  periods,
  onOpen,
}: PeriodCalendarProps & {
  readonly shown: CalendarDate;
  readonly onOpen: (date: CalendarDate, opener: HTMLButtonElement) => void;
}) {
  const { days, blanks } = calendarMonth(shown);
  const recorded = recordedDays(days, periods);
  return (
    <ol
      className="grid grid-cols-7 gap-y-5.25 pb-4.75"
      aria-labelledby="calendar-month"
    >
      {days.map((date, index) => {
        const isToday = date === today;
        const isRecorded = recorded[index] === true;
        return (
          <li
            key={date}
            style={index === 0 ? { gridColumnStart: blanks + 1 } : undefined}
          >
            <button
              type="button"
              className={cn(
                "relative flex h-11 w-full items-center justify-center text-lg font-extrabold focus-visible:z-10",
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
                className="inset-y-0 bg-primary"
              />
              {isToday && <Disc className="top-1 size-9 bg-foreground" />}
              <span aria-hidden="true" className="relative">
                {index + 1}
              </span>
              <span className="sr-only">
                {dayText(date, isToday, isRecorded)}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

const markers = [
  { name: "Period", className: "w-7.5 bg-primary" },
  { name: "Today", className: "w-5 bg-foreground" },
];

function Key() {
  return (
    <section
      className="-mx-2.5 self-stretch rounded-2xl bg-card px-4.5 py-4 text-card-foreground shadow-card"
      aria-labelledby="calendar-key"
    >
      <h2 id="calendar-key" className="mb-3 text-md font-black">
        Key
      </h2>
      <ul className="grid grid-cols-2 gap-x-2.5 gap-y-3">
        {markers.map(({ name, className }) => (
          <li
            key={name}
            className="flex items-center gap-2.5 text-sm font-bold"
          >
            <span aria-hidden="true" className="flex w-7.5 justify-center">
              <span className={cn("h-5 rounded-full", className)} />
            </span>
            {name}
          </li>
        ))}
      </ul>
    </section>
  );
}
