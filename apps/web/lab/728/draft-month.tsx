import { calendarMonth, type CalendarDate, type Period } from "@bloom/domain";
import { cn } from "cn";
import { useState } from "react";
import { CheckIcon } from "#ui/icons";
import { recordedStrip } from "../../src/app/marks-link.tsx";
import {
  dayText,
  isInPeriod,
  MonthName,
  MonthTurns,
  WeekdayLetters,
} from "../../src/app/month.tsx";

export type Look = "band" | "outline" | "track";

interface DraftMonthProps {
  readonly look: Look;
  readonly today: CalendarDate;
  readonly periods?: readonly Period[];
  readonly chosen: CalendarDate | undefined;
  readonly other?:
    { readonly date: CalendarDate; readonly name: string } | undefined;
  readonly joined?: Period | undefined;
  readonly isRefused: boolean;
  readonly onChoose: (date: CalendarDate) => void;
}

const rangeLook = {
  band: "top-1.5 h-8 rounded-full bg-secondary",
  outline: "top-1.5 h-8 rounded-full border-2 border-ring bg-card",
  track: "top-10 h-0.75 rounded-full bg-ring",
};

export function DraftMonth({
  look,
  today,
  periods = [],
  chosen,
  other,
  joined,
  isRefused,
  onChoose,
}: DraftMonthProps) {
  const [shown, setShown] = useState(chosen ?? other?.date ?? today);
  const { days, blanks } = calendarMonth(shown);
  const range = joined?.end && joined.start < joined.end ? joined : undefined;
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
          const isRecorded = periods.some((period) => isInPeriod(date, period));
          const isInRange = range !== undefined && isInPeriod(date, range);
          const isDisc =
            (look === "track" && isToday && !isChosen) ||
            (look === "outline" && isChosen && !isRefused);
          return (
            <div
              key={date}
              className="relative"
              style={index === 0 ? { gridColumnStart: blanks + 1 } : undefined}
            >
              {periods.map((period) => (
                <WeekRun
                  key={period.start}
                  {...{ period, days, index, column }}
                  className={cn("top-1.5 h-8 rounded-full", recordedStrip)}
                />
              ))}
              {range && (
                <WeekRun
                  {...{ period: range, days, index, column }}
                  className={rangeLook[look]}
                  isCentered={look === "track"}
                />
              )}
              <button
                type="button"
                className={cn(
                  "relative flex h-11 w-full items-center justify-center text-lg font-extrabold",
                  date > today && "font-semibold text-muted-foreground",
                  (isToday || isOther || isChosen) &&
                    "font-black text-card-foreground",
                  isDisc && "text-primary-foreground",
                )}
                aria-label={`${dayText(date, isToday, isRecorded)}${isOther ? `, ${other.name}` : ""}`}
                aria-pressed={isChosen}
                onClick={() => {
                  onChoose(date);
                }}
              >
                {isDisc && (
                  <span
                    className={cn(
                      "absolute left-1/2 -translate-x-1/2 rounded-full bg-foreground",
                      isInRange && look === "outline"
                        ? "top-2.25 size-6.5"
                        : "top-1.5 size-8",
                    )}
                  />
                )}
                {isChosen && (
                  <ChosenMark
                    isRefused={isRefused}
                    isRinged={look !== "outline" || isRefused}
                  />
                )}
                {isOther && look === "track" && (
                  <span className="absolute top-9.25 left-1/2 size-2 -translate-x-1/2 rounded-full bg-ring" />
                )}
                {isToday && look !== "track" && (
                  <span
                    className={cn(
                      "absolute top-7.75 left-1/2 h-0.75 w-4 -translate-x-1/2 rounded-full bg-foreground",
                      isDisc && "hidden",
                    )}
                  />
                )}
                <span className="relative">{index + 1}</span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function WeekRun({
  period: { start, end = start },
  days,
  index,
  column,
  className,
  isCentered = false,
}: {
  readonly period: Period;
  readonly days: readonly CalendarDate[];
  readonly index: number;
  readonly column: number;
  readonly className: string;
  readonly isCentered?: boolean;
}) {
  const isMarked = (date: CalendarDate | undefined) =>
    date !== undefined && isInPeriod(date, { start, end });
  const date = days[index];
  if (!isMarked(date) || (column > 0 && isMarked(days[index - 1]))) return null;
  const week = days.slice(index, index + 7 - column).filter(isMarked);
  const last = week.at(-1);
  const cutStart = isCentered && date === start ? 1 : 0;
  const cutEnd = isCentered && last === end ? 1 : 0;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute",
        className,
        date !== start && "rounded-l-none border-l-0",
        last !== end && "rounded-r-none border-r-0",
      )}
      style={{
        left: `${String(cutStart * 50)}%`,
        width: `${String((week.length - (cutStart + cutEnd) / 2) * 100)}%`,
      }}
    />
  );
}

function ChosenMark({
  isRefused,
  isRinged,
}: {
  readonly isRefused: boolean;
  readonly isRinged: boolean;
}) {
  return (
    <>
      {isRinged && (
        <span
          className={cn(
            "absolute top-px left-1/2 size-10.5 -translate-x-1/2 rounded-full border-3 bg-card",
            isRefused ? "border-destructive" : "border-ring",
          )}
        />
      )}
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
