import {
  addDays,
  compareCalendarDates,
  formatCalendarDate,
  inclusiveSpan,
} from "@bloom/domain";
import type { CalendarDate, Period } from "@bloom/domain";
import { cn } from "cn";
import { Button } from "#ui/button";
import { DrawerDescription } from "#ui/drawer";
import { dateRange, monthDay } from "./dates.ts";
import type { RecordedPeriod } from "./period-date-form.tsx";

const mostLabels = 14;

const enteredBar = "border-3 border-primary bg-card";
const recordedBar = "bg-primary";

export function OverlapQuestion({
  entered,
  enteredName,
  recorded,
  onEditEntered,
  onEditRecorded,
  onCancel,
}: {
  readonly entered: Period;
  readonly enteredName: string;
  readonly recorded: readonly RecordedPeriod[];
  readonly onEditEntered: () => void;
  readonly onEditRecorded: (period: RecordedPeriod) => void;
  readonly onCancel: () => void;
}) {
  const inOrder = recorded.toSorted((a, b) =>
    compareCalendarDates(a.start, b.start),
  );
  return (
    <>
      <DrawerDescription className="leading-[1.45] text-muted-foreground">
        Nothing was saved. Edit one of these periods to fix it.
      </DrawerDescription>
      <Timeline entered={entered} recorded={inOrder} />
      <ul className="overflow-hidden rounded-xl bg-card-muted">
        <PeriodRow
          name={enteredName}
          period={entered}
          barClassName={enteredBar}
          onEdit={onEditEntered}
        />
        {inOrder.map((period) => (
          <PeriodRow
            key={period.id}
            name="Already recorded"
            period={period}
            barClassName={recordedBar}
            onEdit={() => {
              onEditRecorded(period);
            }}
          />
        ))}
      </ul>
      <Button variant="secondary" onClick={onCancel}>
        Cancel
      </Button>
    </>
  );
}

function PeriodRow({
  name,
  period: { start, end },
  barClassName,
  onEdit,
}: {
  readonly name: string;
  readonly period: Period;
  readonly barClassName: string;
  readonly onEdit: () => void;
}) {
  const dates = end ? dateRange(start, end) : `Started ${monthDay(start)}`;
  return (
    <li className="flex min-h-15 items-center gap-3 border-border py-2 pr-2 pl-4 not-first:border-t">
      <span
        aria-hidden="true"
        className={cn("h-5 w-7.5 shrink-0 rounded-full", barClassName)}
      />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-xs font-extrabold text-muted-foreground">
          {name}
        </span>
        <span className="text-lg font-black">{dates}</span>
      </span>
      <Button
        variant="link"
        size="compact"
        className="px-3 font-black underline"
        aria-label={`Edit ${dates}`}
        onClick={onEdit}
      >
        Edit
      </Button>
    </li>
  );
}

const lastDay = ({ start, end = start }: Period) => end;
const earlier = (a: CalendarDate, b: CalendarDate) => (a < b ? a : b);
const later = (a: CalendarDate, b: CalendarDate) => (a > b ? a : b);

function Timeline({
  entered,
  recorded,
}: {
  readonly entered: Period;
  readonly recorded: readonly RecordedPeriod[];
}) {
  const all = [entered, ...recorded];
  const first = addDays(all.map(({ start }) => start).reduce(earlier), -1);
  const last = addDays(all.map(lastDay).reduce(later), 1);
  const length = inclusiveSpan(first, last);
  const labels =
    length > mostLabels
      ? [first, last]
      : Array.from({ length }, (_, index) => addDays(first, index));
  const share = (days: number) => `${String((100 * days) / length)}%`;
  const place = (start: CalendarDate, end: CalendarDate) => ({
    left: share(inclusiveSpan(first, start) - 1),
    width: share(inclusiveSpan(start, end)),
  });
  return (
    <div
      aria-hidden="true"
      className="flex flex-col gap-2 rounded-xl bg-card-muted px-3.5 pt-3.5 pb-3"
    >
      <div className="relative h-10">
        {recorded.map((period) => (
          <span
            key={period.id}
            className={cn("absolute top-0 h-4 rounded-full", recordedBar)}
            style={place(period.start, lastDay(period))}
          />
        ))}
        <span
          className={cn("absolute bottom-0 h-4 rounded-full", enteredBar)}
          style={place(entered.start, lastDay(entered))}
        />
        {recorded.map((period) => (
          <span
            key={period.id}
            className="absolute -inset-y-1 rounded-sm border-2 border-foreground"
            style={place(
              later(entered.start, period.start),
              earlier(lastDay(entered), lastDay(period)),
            )}
          />
        ))}
      </div>
      <div
        className={cn(
          "flex text-2xs font-extrabold text-muted-foreground",
          length > mostLabels && "justify-between",
        )}
      >
        {labels.map((date) => (
          <span
            key={date}
            className={cn("text-center", length <= mostLabels && "flex-1")}
          >
            {formatCalendarDate(date, { day: "numeric" })}
          </span>
        ))}
      </div>
    </div>
  );
}
