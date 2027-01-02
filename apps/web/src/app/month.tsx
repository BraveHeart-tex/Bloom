import {
  addDays,
  addMonths,
  calendarMonth,
  formatCalendarDate,
} from "@bloom/domain";
import type { CalendarDate, Period } from "@bloom/domain";
import { cn } from "cn";
import { useState } from "react";
import { Button } from "#ui/button";
import { BackIcon, CheckIcon, ChevronIcon } from "#ui/icons";
import { weekdayDate } from "./dates.ts";
import { recordedStrip } from "./marks-link.tsx";

const weekdays = ["M", "T", "W", "T", "F", "S", "S"];

interface MonthProps {
  readonly today: CalendarDate;
  readonly periods?: readonly Period[];
  readonly chosen: CalendarDate | undefined;
  readonly other?:
    { readonly date: CalendarDate; readonly name: string } | undefined;
  readonly joined?: Period | undefined;
  readonly isRefused: boolean;
  readonly onChoose: (date: CalendarDate) => void;
}

export function Month({
  today,
  periods = [],
  chosen,
  other,
  joined,
  isRefused,
  onChoose,
}: MonthProps) {
  const [shown, setShown] = useState(chosen ?? other?.date ?? today);
  const { days, blanks } = calendarMonth(shown);
  const recorded = runOf(days, (date) =>
    periods.some((period) => isInPeriod(date, period)),
  );
  const range = joined?.end && joined.start < joined.end ? joined : undefined;
  const markedAlone = range || other?.date === chosen ? undefined : other?.date;
  const band = runOf(days, (date) => (range ? isInPeriod(date, range) : false));
  return (
    <div className="-mx-2 flex flex-col gap-1.5">
      <div className="flex items-center gap-2 px-2">
        <h3 className="flex-1 text-2xl font-black" aria-live="polite">
          <MonthName shown={shown} />
        </h3>
        <MonthTurns shown={shown} onTurn={setShown} />
      </div>
      <WeekdayLetters />
      <div className="grid min-h-66 grid-cols-7 content-start">
        {days.map((date, index) => {
          const column = (blanks + index) % 7;
          const isToday = date === today;
          const isChosen = date === chosen;
          const isOther = date === other?.date && !isChosen;
          const isMarked = band.marked[index] === true || date === markedAlone;
          return (
            <button
              key={date}
              type="button"
              className={cn(
                "relative h-11 min-w-11 text-lg font-extrabold",
                date > today &&
                  !isMarked &&
                  "font-semibold text-muted-foreground",
                (isToday || isOther || isChosen) &&
                  "font-black text-card-foreground",
              )}
              style={index === 0 ? { gridColumnStart: blanks + 1 } : undefined}
              aria-label={`${dayText(date, isToday, recorded.marked[index] === true)}${isOther ? `, ${other.name}` : ""}`}
              aria-pressed={isChosen}
              onClick={() => {
                onChoose(date);
              }}
            >
              <WeekRun
                days={recorded.marked}
                joined={recorded.joined}
                index={index}
                column={column}
                strip="recorded"
                className={cn("top-1.5", recordedStrip)}
              />
              <WeekRun
                days={band.marked}
                joined={band.joined}
                index={index}
                column={column}
                strip="chosen"
                className="top-1.5 bg-secondary"
              />
              {date === markedAlone && (
                <span
                  data-mark="other"
                  className="absolute top-1.5 left-1/2 size-8 -translate-x-1/2 rounded-full bg-secondary"
                />
              )}
              {isChosen && <ChosenMark isRefused={isRefused} />}
              {isToday && (
                <span className="absolute top-7.75 left-1/2 h-0.75 w-4 -translate-x-1/2 rounded-full bg-foreground" />
              )}
              <span className="relative">{index + 1}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export const recordedDays = (
  days: readonly CalendarDate[],
  periods: readonly Period[],
) => days.map((date) => periods.some((period) => isInPeriod(date, period)));

export const isInPeriod = (
  date: CalendarDate,
  { start, end = start }: Period,
) => start <= date && date <= end;

export const dayText = (
  date: CalendarDate,
  isToday: boolean,
  isRecorded: boolean,
) =>
  `${weekdayDate(date)}${isToday ? ", today" : ""}${isRecorded ? ", period" : ""}`;

export function MonthName({
  shown,
  yearClassName,
}: {
  readonly shown: CalendarDate;
  readonly yearClassName?: string;
}) {
  return (
    <>
      {formatCalendarDate(shown, { month: "long" })}{" "}
      <span className={cn("text-muted-foreground", yearClassName)}>
        {formatCalendarDate(shown, { year: "numeric" })}
      </span>
    </>
  );
}

const turns = [
  { name: "Previous month", months: -1, Icon: BackIcon },
  { name: "Next month", months: 1, Icon: ChevronIcon },
];

export function MonthTurns({
  shown,
  onTurn,
  className,
}: {
  readonly shown: CalendarDate;
  readonly onTurn: (shown: CalendarDate) => void;
  readonly className?: string;
}) {
  return turns.map(({ name, months, Icon }) => (
    <Button
      key={name}
      variant="secondary"
      size="icon"
      className={cn("[&_svg]:size-5", className)}
      aria-label={name}
      onClick={() => {
        onTurn(addMonths(shown, months));
      }}
    >
      <Icon />
    </Button>
  ));
}

export function WeekdayLetters() {
  return (
    <div
      aria-hidden="true"
      className="grid grid-cols-7 text-center text-2xs font-extrabold text-muted-foreground"
    >
      {weekdays.map((letter, index) => (
        <span key={index}>{letter}</span>
      ))}
    </div>
  );
}

export function runOf(
  days: readonly CalendarDate[],
  isOn: (date: CalendarDate) => boolean,
) {
  const marked = days.map(isOn);
  const first = days[0];
  const last = days.at(-1);
  return {
    marked,
    joined: [
      first !== undefined && isOn(addDays(first, -1)),
      ...marked,
      last !== undefined && isOn(addDays(last, 1)),
    ],
  };
}

export function WeekRun({
  days,
  joined,
  index,
  column,
  strip,
  className,
}: {
  readonly days: readonly boolean[];
  readonly joined?: readonly boolean[];
  readonly index: number;
  readonly column: number;
  readonly strip?:
    "recorded" | "ahead" | "expected" | "fertile" | "late" | "chosen";
  readonly className: string;
}) {
  if (!days[index] || (column > 0 && days[index - 1])) return null;
  const week = days.slice(index, index + 7 - column);
  const end = week.indexOf(false);
  const length = end === -1 ? week.length : end;
  return (
    <span
      aria-hidden="true"
      data-strip={strip}
      className={cn(
        "pointer-events-none absolute top-0 left-0 h-8 rounded-full",
        className,
        joined?.[index] && "rounded-l-none border-l-0",
        joined?.[index + length + 1] && "rounded-r-none border-r-0",
      )}
      style={{ width: `${String(length * 100)}%` }}
    />
  );
}

export function Disc({ className }: { readonly className: string }) {
  return (
    <span
      className={cn(
        "absolute top-0.5 left-1/2 size-10 -translate-x-1/2 rounded-full",
        className,
      )}
    />
  );
}

function ChosenMark({ isRefused }: Pick<MonthProps, "isRefused">) {
  return (
    <>
      <span
        className={cn(
          "absolute top-px left-1/2 size-10.5 -translate-x-1/2 rounded-full border-3 bg-card",
          isRefused ? "border-destructive" : "border-ring",
        )}
      />
      <span
        className={cn(
          "absolute -top-0.75 right-0 z-10 flex size-4.5 items-center justify-center rounded-full text-xs font-black text-card",
          isRefused ? "bg-destructive" : "bg-ring",
        )}
      >
        {isRefused ? "!" : <CheckIcon />}
      </span>
    </>
  );
}
