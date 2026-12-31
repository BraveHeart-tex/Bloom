import type { CalendarDate } from "@bloom/domain";
import type { MouseEvent } from "react";
import { Button } from "#ui/button";
import { Companion } from "#ui/companion";
import { HistoryPlaceholder } from "#ui/history-placeholder";
import { monthDay, weekdayDate } from "./dates.ts";

interface DayCardProps {
  readonly day: CalendarDate;
  readonly today: CalendarDate;
  readonly isEmpty: boolean;
  readonly onOpen: (opener: HTMLButtonElement) => void;
}

export function DayCard({ day, today, isEmpty, onOpen }: DayCardProps) {
  const open = ({ currentTarget }: MouseEvent<HTMLButtonElement>) => {
    onOpen(currentTarget);
  };
  if (isEmpty && day <= today) {
    const isToday = day === today;
    return (
      <section
        aria-labelledby="selected-day"
        className="-mx-2.5 flex items-center gap-3 self-stretch rounded-2xl bg-card py-3 pr-4.5 pl-3 text-card-foreground shadow-card"
      >
        <Companion pose="waving" className="size-28 shrink-0" />
        <div className="flex flex-1 flex-col items-start gap-2.5">
          <h2 id="selected-day" className="text-xl leading-[1.3] font-black">
            {isToday ? "Nothing logged today" : "Nothing logged"}
          </h2>
          <Button size="compact" className="px-5 font-black" onClick={open}>
            {isToday ? "Log today" : `Log ${monthDay(day)}`}
          </Button>
        </div>
      </section>
    );
  }
  return (
    <section
      aria-labelledby="selected-day"
      className="-mx-2.5 flex flex-col gap-1.5 self-stretch rounded-2xl bg-card px-4.5 pt-1.5 pb-3.5 text-card-foreground shadow-card"
    >
      <div className="flex min-h-11 items-center justify-between gap-3">
        <h2 id="selected-day" className="text-xl font-black">
          {weekdayDate(day, "short")}
        </h2>
        {!isEmpty && (
          <Button
            variant="link"
            size="compact"
            className="-mr-3.5 font-black underline"
            onClick={open}
          >
            Edit
          </Button>
        )}
      </div>
      {day > today && (
        <p className="text-sm leading-[1.45] text-muted-foreground">
          You can log this day from {monthDay(day)}.
        </p>
      )}
    </section>
  );
}

export function DayCardPlaceholder() {
  return (
    <HistoryPlaceholder className="-mx-2.5 h-34 self-stretch rounded-2xl bg-card shadow-card" />
  );
}
