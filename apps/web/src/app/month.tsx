import { addMonths, calendarMonth, formatCalendarDate } from "@bloom/domain";
import type { CalendarDate, Period } from "@bloom/domain";
import { cn } from "cn";
import { useState } from "react";
import { Button } from "#ui/button";
import { BackIcon, CheckIcon, ChevronIcon } from "#ui/icons";
import { weekdayDate } from "./dates.ts";

const weekdays = ["M", "T", "W", "T", "F", "S", "S"];

interface MonthProps {
  readonly today: CalendarDate;
  readonly periods: readonly Period[];
  readonly chosen: CalendarDate;
  readonly joinedFrom?: CalendarDate | undefined;
  readonly isRefused: boolean;
  readonly onChoose: (date: CalendarDate) => void;
}

export function Month({
  today,
  periods,
  chosen,
  joinedFrom = chosen,
  isRefused,
  onChoose,
}: MonthProps) {
  const [shown, setShown] = useState(chosen);
  const { days, blanks } = calendarMonth(shown);
  const recorded = days.map((date) =>
    periods.some(({ start, end = start }) => start <= date && date <= end),
  );
  const joined = days.map(
    (date) => joinedFrom < chosen && joinedFrom <= date && date <= chosen,
  );
  const turn = (name: string, months: number, Icon: typeof BackIcon) => (
    <Button
      variant="secondary"
      size="icon"
      className="[&_svg]:size-5"
      aria-label={name}
      onClick={() => {
        setShown(addMonths(shown, months));
      }}
    >
      <Icon />
    </Button>
  );
  return (
    <div className="-mx-2 flex flex-col gap-1.5">
      <div className="flex items-center gap-2 px-2">
        <h3 className="flex-1 text-2xl font-black" aria-live="polite">
          {formatCalendarDate(shown, { month: "long" })}{" "}
          <span className="text-muted-foreground">
            {formatCalendarDate(shown, { year: "numeric" })}
          </span>
        </h3>
        {turn("Previous month", -1, BackIcon)}
        {turn("Next month", 1, ChevronIcon)}
      </div>
      <div
        aria-hidden="true"
        className="grid grid-cols-7 text-center text-2xs font-extrabold text-muted-foreground"
      >
        {weekdays.map((letter, index) => (
          <span key={index}>{letter}</span>
        ))}
      </div>
      <div className="grid min-h-66 grid-cols-7 content-start">
        {days.map((date, index) => {
          const column = (blanks + index) % 7;
          const isToday = date === today;
          const isChosen = date === chosen;
          const isRecorded = recorded[index] === true;
          return (
            <button
              key={date}
              type="button"
              className={cn(
                "relative h-11 min-w-11 text-lg font-extrabold",
                date > today && "font-semibold text-muted-foreground",
                (isRecorded || isToday) && "text-primary-foreground",
                isChosen && "font-black text-card-foreground",
              )}
              style={index === 0 ? { gridColumnStart: blanks + 1 } : undefined}
              aria-label={`${weekdayDate(date)}${isToday ? ", today" : ""}${isRecorded ? ", period" : ""}`}
              aria-pressed={isChosen}
              onClick={() => {
                onChoose(date);
              }}
            >
              <Band
                days={joined}
                index={index}
                column={column}
                className="bg-secondary"
              />
              {isRecorded && !recorded[index - 1] && !recorded[index + 1] ? (
                <Disc className="bg-primary" />
              ) : (
                <Band
                  days={recorded}
                  index={index}
                  column={column}
                  className="bg-primary"
                />
              )}
              {isToday && !isChosen && <Disc className="bg-foreground" />}
              {isChosen && <ChosenMark isRefused={isRefused} />}
              <span className="relative">{index + 1}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Band({
  days,
  index,
  column,
  className,
}: {
  readonly days: readonly boolean[];
  readonly index: number;
  readonly column: number;
  readonly className: string;
}) {
  return (
    days[index] && (
      <span
        className={cn(
          "absolute inset-x-0 inset-y-0.5",
          (column === 0 || !days[index - 1]) && "rounded-l-full",
          (column === 6 || !days[index + 1]) && "rounded-r-full",
          className,
        )}
      />
    )
  );
}

function Disc({ className }: { readonly className: string }) {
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
