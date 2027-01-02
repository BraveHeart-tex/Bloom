import { calendarMonth, type CalendarDate } from "@bloom/domain";
import { cn } from "cn";
import { useState } from "react";
import { Disc } from "../disc.tsx";
import { CheckIcon } from "#ui/icons";
import {
  dayText,
  MonthName,
  MonthTurns,
  WeekdayLetters,
} from "../../src/app/month.tsx";

export function Month({
  today,
  chosen,
  isRefused,
  onChoose,
}: {
  readonly today: CalendarDate;
  readonly chosen: CalendarDate | undefined;
  readonly isRefused: boolean;
  readonly onChoose: (date: CalendarDate) => void;
}) {
  const [shown, setShown] = useState(chosen ?? today);
  const { days, blanks } = calendarMonth(shown);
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
          const isToday = date === today;
          const isChosen = date === chosen;
          return (
            <button
              key={date}
              type="button"
              className={cn(
                "relative h-11 min-w-11 text-lg font-extrabold",
                date > today && "font-semibold text-muted-foreground",
                isToday && "text-primary-foreground",
                isChosen && "font-black text-card-foreground",
              )}
              style={index === 0 ? { gridColumnStart: blanks + 1 } : undefined}
              aria-label={dayText(date, isToday, false)}
              aria-pressed={isChosen}
              onClick={() => {
                onChoose(date);
              }}
            >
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

function ChosenMark({ isRefused }: { readonly isRefused: boolean }) {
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
