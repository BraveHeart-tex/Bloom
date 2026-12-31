import type { CalendarDate, Period } from "@bloom/domain";
import { cn } from "cn";
import { Button } from "#ui/button";
import { dateRange, monthDay } from "./dates.ts";
import { GapSwatch } from "./gap-swatch.tsx";
import { type HistoryTime, historyTimeName } from "./history-time.ts";
import type { RecordedPeriod } from "./period-date-form.tsx";

type Open = (opener: HTMLButtonElement) => void;

export function PeriodCard({
  day,
  today,
  period,
  time,
  isMarked,
  onEditPeriod,
  onEditMark,
}: {
  readonly day: CalendarDate;
  readonly today: CalendarDate;
  readonly period: RecordedPeriod | undefined;
  readonly time: HistoryTime | undefined;
  readonly isMarked: boolean;
  readonly onEditPeriod: Open;
  readonly onEditMark: Open;
}) {
  const note =
    day > today
      ? `You can log this day${period ? "" : " or record a period"} from ${monthDay(day)}.`
      : period && !period.end && "Last day not recorded yet.";
  return (
    <section
      aria-labelledby="day-detail-period"
      className="flex flex-col rounded-2xl bg-card px-4 py-1.5 text-card-foreground shadow-card"
    >
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3">
        <h3 id="day-detail-period" className="font-black">
          Period
        </h3>
        <div className="flex flex-wrap items-center gap-x-1">
          <p
            className={cn(
              "text-md",
              period ? "font-extrabold" : "font-bold text-muted-foreground",
            )}
          >
            {period ? recordedDates(period) : "None recorded"}
          </p>
          {(period ?? day <= today) && (
            <Button
              variant="link"
              size="compact"
              className="-mr-3.5 shrink-0 font-black underline"
              onClick={({ currentTarget }) => {
                onEditPeriod(currentTarget);
              }}
            >
              {period ? "Edit" : "Record period"}
            </Button>
          )}
        </div>
      </div>
      {note && (
        <p className="pb-2 text-sm leading-[1.45] text-muted-foreground">
          {note}
        </p>
      )}
      {time && day <= today && (
        <div className="mt-1.5 flex min-h-11 flex-wrap items-center gap-x-3 border-t border-border pt-1.5">
          {isMarked && (
            <>
              <GapSwatch />
              <div className="flex-1 leading-[1.3]">
                <p className="font-extrabold whitespace-nowrap">
                  Incomplete history
                </p>
                <p className="text-sm font-semibold text-muted-foreground">
                  {historyTimeName(time.days, "short")}
                </p>
              </div>
            </>
          )}
          <Button
            key={isMarked ? "remove" : "mark"}
            variant="link"
            size="compact"
            className={cn(
              "font-black underline",
              isMarked ? "-mr-3.5" : "-ml-3.5",
            )}
            onClick={({ currentTarget }) => {
              onEditMark(currentTarget);
            }}
          >
            {isMarked ? "Remove mark" : "Don’t remember the dates?"}
          </Button>
        </div>
      )}
    </section>
  );
}

const recordedDates = ({ start, end }: Period) =>
  end ? dateRange(start, end, "short") : `Started ${monthDay(start, "short")}`;
