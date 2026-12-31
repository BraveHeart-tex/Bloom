import { calendarMonth } from "@bloom/domain";
import type { CalendarDate } from "@bloom/domain";
import { cn } from "cn";
import { type ReactNode, type RefObject, useRef, useState } from "react";
import { HistoryPlaceholder } from "#ui/history-placeholder";
import { IntimacyIcon, LoggedIcon, SpottingIcon } from "#ui/icons";
import type { AccountSession, LoggedDay, PeriodHistory } from "../local";
import { FailureMessage } from "./access-screens.tsx";
import { useToday } from "./dates.ts";
import { DayDetailDrawer } from "./day-detail.tsx";
import { EmptyMonth } from "./empty-month.tsx";
import { gapOutline, GapSwatch } from "./gap-swatch.tsx";
import { historyTimeOf, isMarkedIncomplete } from "./history-time.ts";
import type { History } from "./history.ts";
import {
  Band,
  dayText,
  Disc,
  MonthName,
  MonthTurns,
  recordedDays,
  WeekdayLetters,
} from "./month.tsx";

export function Calendar({
  account,
  history,
}: {
  readonly account: AccountSession;
  readonly history: History;
}) {
  const today = useToday(account);
  const { sexualActivity } = history;
  const showsIntimacy =
    sexualActivity.kind === "read" && sexualActivity.value.enabled;
  switch (history.periods.kind) {
    case "loading":
      return <CalendarPending today={today} showsIntimacy={showsIntimacy} />;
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
          periods={history.periods.value.periods}
          gaps={history.periods.value.gaps}
          logged={history.logged}
          encounters={history.encounters}
          sexualActivity={sexualActivity}
          showsIntimacy={showsIntimacy}
          isLoading={history.isCalendarLoading}
          shown={history.shown}
          onTurn={history.setShown}
        />
      );
  }
}

interface PeriodCalendarProps {
  readonly today: CalendarDate;
  readonly periods: PeriodHistory["periods"];
  readonly gaps: PeriodHistory["gaps"];
}

function PeriodCalendar({
  account,
  today,
  periods,
  gaps,
  logged,
  encounters,
  sexualActivity,
  showsIntimacy,
  isLoading,
  shown,
  onTurn,
}: PeriodCalendarProps & {
  readonly account: AccountSession;
  readonly logged: History["logged"];
  readonly encounters: History["encounters"];
  readonly sexualActivity: History["sexualActivity"];
  readonly showsIntimacy: boolean;
  readonly isLoading: boolean;
  readonly shown: CalendarDate;
  readonly onTurn: (month: CalendarDate) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [{ day, opening }, setOpened] = useState({ day: today, opening: 0 });
  const returnTo = useRef<HTMLButtonElement>(null);
  const firstDay = useRef<HTMLButtonElement>(null);
  const reads = [logged, encounters, sexualActivity];
  if (reads.some(({ kind }) => kind === "fenced")) return null;
  if (reads.some(({ kind }) => kind === "storage-failed"))
    return <FailureMessage failure="storage-failed" />;
  if (isLoading)
    return <CalendarPending today={today} showsIntimacy={showsIntimacy} />;
  return (
    <>
      <CalendarMonth
        shown={shown}
        onTurn={onTurn}
        showsIntimacy={showsIntimacy}
        belowDays={
          <EmptyMonth
            key={shown}
            account={account}
            shown={shown}
            today={today}
            periods={periods}
            gaps={gaps}
            firstDay={firstDay}
          />
        }
      >
        <MonthDays
          firstDay={firstDay}
          shown={shown}
          today={today}
          periods={periods}
          gaps={gaps}
          logged={logged.kind === "read" ? logged.value.days : []}
          encounterDates={
            encounters.kind === "read" ? encounters.value.dates : []
          }
          onOpen={(date, opener) => {
            returnTo.current = opener;
            setOpened({ day: date, opening: opening + 1 });
            setIsOpen(true);
          }}
        />
      </CalendarMonth>
      <DayDetailDrawer
        isOpen={isOpen}
        opening={opening}
        onClose={() => {
          setIsOpen(false);
        }}
        finalFocus={returnTo}
        account={account}
        periods={periods}
        gaps={gaps}
        day={day}
      />
    </>
  );
}

function CalendarMonth({
  shown,
  onTurn,
  showsIntimacy,
  belowDays,
  children,
}: {
  readonly shown: CalendarDate;
  readonly onTurn?: (shown: CalendarDate) => void;
  readonly showsIntimacy: boolean;
  readonly belowDays?: ReactNode;
  readonly children: ReactNode;
}) {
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
          {onTurn ? (
            <MonthTurns
              shown={shown}
              onTurn={onTurn}
              className="bg-card text-card-foreground shadow-control"
            />
          ) : (
            <div aria-hidden="true" className="flex gap-2.5">
              {[0, 1].map((turn) => (
                <div
                  key={turn}
                  className="size-11 rounded-full bg-card shadow-control"
                />
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="-mx-2.5 flex flex-col gap-2 self-stretch rounded-3xl bg-card px-[clamp(0px,(100%+1.25rem-308px)/2,0.625rem)] pt-3.5 pb-2 text-card-foreground shadow-card">
        <WeekdayLetters />
        {children}
      </div>
      {belowDays}
      <Key showsIntimacy={showsIntimacy} />
    </>
  );
}

function CalendarPending({
  today,
  showsIntimacy,
}: {
  readonly today: CalendarDate;
  readonly showsIntimacy: boolean;
}) {
  const { days, blanks } = calendarMonth(today);
  return (
    <CalendarMonth shown={today} showsIntimacy={showsIntimacy}>
      <div aria-hidden="true" className="grid grid-cols-7 gap-y-3.5 pb-2">
        {days.map((date, index) => (
          <div
            key={date}
            className="flex h-12 justify-center pt-0.5"
            style={index === 0 ? { gridColumnStart: blanks + 1 } : undefined}
          >
            <HistoryPlaceholder className="size-7" />
          </div>
        ))}
      </div>
    </CalendarMonth>
  );
}

function MonthDays({
  firstDay,
  shown,
  today,
  periods,
  gaps,
  logged,
  encounterDates,
  onOpen,
}: PeriodCalendarProps & {
  readonly firstDay: RefObject<HTMLButtonElement | null>;
  readonly shown: CalendarDate;
  readonly logged: readonly LoggedDay[];
  readonly encounterDates: readonly CalendarDate[];
  readonly onOpen: (date: CalendarDate, opener: HTMLButtonElement) => void;
}) {
  const { days, blanks } = calendarMonth(shown);
  const recorded = recordedDays(days, periods);
  const incomplete = days.map(
    (date) =>
      date <= today && isMarkedIncomplete(historyTimeOf(date, periods), gaps),
  );
  return (
    <ol
      className="grid grid-cols-7 gap-y-3.5 pb-2"
      aria-labelledby="calendar-month"
    >
      {days.map((date, index) => {
        const column = (blanks + index) % 7;
        const isToday = date === today;
        const isRecorded = recorded[index] === true;
        const isAhead = isRecorded && date > today;
        const isIncomplete = incomplete[index] === true;
        const { hasSpotting = false, hasOther = false } =
          logged.find((day) => day.date === date) ?? {};
        const hasEncounter = encounterDates.includes(date);
        return (
          <li
            key={date}
            className="relative"
            style={index === 0 ? { gridColumnStart: blanks + 1 } : undefined}
          >
            <GapOutline days={incomplete} index={index} column={column} />
            <button
              ref={index === 0 ? firstDay : undefined}
              type="button"
              className={cn(
                "relative flex h-12 w-full flex-col items-center text-lg font-extrabold focus-visible:z-10",
                ((isRecorded && !isAhead) || isToday) &&
                  "font-black text-primary-foreground",
              )}
              onClick={({ currentTarget }) => {
                onOpen(date, currentTarget);
              }}
            >
              <Band
                days={recorded}
                index={index}
                column={column}
                className={cn(
                  "inset-y-auto top-0 h-8",
                  isAhead ? daysAhead : "bg-primary",
                  isAhead && [
                    "border-x-0",
                    (column === 0 || !recorded[index - 1]) && "border-l-2",
                    (column === 6 || !recorded[index + 1]) && "border-r-2",
                  ],
                )}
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
                {isAhead && ", ahead"}
                {isIncomplete && ", incomplete history"}
                {hasSpotting && ", spotting"}
                {hasOther && ", logged"}
                {hasEncounter && ", intimacy"}
              </span>
              <span
                aria-hidden="true"
                className="relative mt-0.5 flex h-3.5 items-center justify-center gap-0.75 has-[>:nth-child(4)]:gap-px"
              >
                {isIncomplete && !incomplete[index - 1] && (
                  <span className="text-xs leading-none font-black text-muted-foreground">
                    ?
                  </span>
                )}
                {hasSpotting && <SpottingIcon />}
                {hasOther && <LoggedIcon />}
                {hasEncounter && <IntimacyIcon />}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function GapOutline({
  days,
  index,
  column,
}: {
  readonly days: readonly boolean[];
  readonly index: number;
  readonly column: number;
}) {
  if (!days[index] || (column > 0 && days[index - 1])) return null;
  const week = days.slice(index, index + 7 - column);
  const end = week.indexOf(false);
  const length = end === -1 ? week.length : end;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute top-0 left-0 h-8 rounded-full",
        gapOutline,
      )}
      style={{ width: `${String(length * 100)}%` }}
    />
  );
}

const daysAhead = "border-2 border-primary bg-accent";

const markers = [
  { name: "Period", drawing: <Swatch className="w-7.5 bg-primary" /> },
  {
    name: "Days ahead",
    drawing: <Swatch className={cn("w-7.5", daysAhead)} />,
  },
  { name: "Incomplete", drawing: <GapSwatch /> },
  { name: "Spotting", drawing: <SpottingIcon /> },
  { name: "Logged", drawing: <LoggedIcon /> },
  { name: "Intimacy", drawing: <IntimacyIcon /> },
  { name: "Today", drawing: <Swatch className="w-5 bg-foreground" /> },
];

function Swatch({ className }: { readonly className: string }) {
  return <span className={cn("h-5 rounded-full", className)} />;
}

function Key({ showsIntimacy }: { readonly showsIntimacy: boolean }) {
  const shown = markers.filter(
    ({ name }) => showsIntimacy || name !== "Intimacy",
  );
  return (
    <section
      className="-mx-2.5 self-stretch rounded-2xl bg-card px-4.5 py-4 text-card-foreground shadow-card"
      aria-labelledby="calendar-key"
    >
      <h2 id="calendar-key" className="mb-3 text-md font-black">
        Key
      </h2>
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(8.25rem,1fr))] gap-x-2.5 gap-y-3">
        {shown.map(({ name, drawing }) => (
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
