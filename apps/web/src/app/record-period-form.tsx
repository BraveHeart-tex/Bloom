import type { CalendarDate, Period } from "@bloom/domain";
import { cn } from "cn";
import { useRef, useState, type RefObject } from "react";
import { Button } from "#ui/button";
import type { AccountSession, GapAnswers } from "../local";
import { dateRange, monthDay, useToday } from "./dates.ts";
import { Month } from "./month.tsx";
import type { RecordedPeriod } from "./period-date-form.tsx";
import {
  type DateField,
  problemWith,
  RefusedBadge,
  SaveActions,
  type Split,
  usePeriodSave,
} from "./period-saving.tsx";

const fieldNames = { start: "First day", end: "Last day" };

export interface PeriodEntry {
  readonly dates: Period;
  readonly period?: RecordedPeriod;
}

export const savePeriod = (
  account: AccountSession,
  { dates, period }: PeriodEntry,
  gapAnswers?: GapAnswers,
) =>
  period
    ? account.correctPeriodDates({
        ...dates,
        id: period.id,
        expectedRevision: period.revision,
        gapAnswers,
      })
    : account.recordPeriodStart({ ...dates, gapAnswers });

export function RecordPeriodForm({
  account,
  isSavingRef,
  entry,
  opensOn,
  onSaved,
  onOverlap,
  onSplit,
  onCancel,
}: {
  readonly account: AccountSession;
  readonly isSavingRef: RefObject<boolean>;
  readonly entry: PeriodEntry;
  readonly opensOn: DateField;
  readonly onSaved: () => void;
  readonly onOverlap?: (
    dates: Period,
    recorded: readonly RecordedPeriod[],
  ) => void;
  readonly onSplit: (dates: Period, split: Split) => void;
  readonly onCancel: () => void;
}) {
  const today = useToday(account);
  const [dates, setDates] = useState(entry.dates);
  const [field, setField] = useState(opensOn);
  const lastDay = useRef<HTMLButtonElement>(null);
  const { start, end } = dates;
  const saving = usePeriodSave({
    isSavingRef,
    command: () => savePeriod(account, { ...entry, dates }),
    explain: (refusal) =>
      problemWith(
        refusal,
        dates,
        `${dateRange(start, end ?? start)} ${end && end !== start ? "are" : "is"}`,
        account.today(),
        "the first day",
      ),
    onRefused: (refused) => {
      if (refused.field) setField(refused.field);
    },
    onOverlap:
      onOverlap &&
      ((recorded) => {
        onOverlap(dates, recorded);
      }),
    onSplit: (split) => {
      onSplit(dates, split);
    },
    onSaved,
  });
  const { problem, clearProblem } = saving;
  const other = field === "end" ? "start" : "end";
  const otherDate = dates[other];

  return (
    <>
      <div role="group" aria-label="Period dates" className="flex gap-2.5">
        {(["start", "end"] as const).map((name) => (
          <DateTile
            key={name}
            ref={name === "end" ? lastDay : undefined}
            name={fieldNames[name]}
            date={dates[name]}
            isChosen={field === name}
            isRefused={problem !== undefined}
            onChoose={() => {
              setField(name);
              clearProblem();
            }}
          />
        ))}
      </div>
      <Month
        key={field}
        today={today}
        periods={[]}
        chosen={dates[field]}
        other={
          otherDate && {
            date: otherDate,
            name: fieldNames[other].toLowerCase(),
          }
        }
        joined={problem && !problem.canRetry ? undefined : dates}
        isRefused={problem !== undefined}
        onChoose={(date) => {
          setDates({ ...dates, [field]: date });
          clearProblem();
        }}
      />
      <SaveActions name="Save period" saving={saving} onCancel={onCancel}>
        <div className="flex min-h-11 items-center">
          {end ? (
            field === "end" && (
              <Button
                variant="link"
                size="compact"
                className="-mx-3.5 font-black underline"
                onClick={() => {
                  setDates({ start });
                  lastDay.current?.focus();
                }}
              >
                Remove last day
              </Button>
            )
          ) : (
            <p className="text-sm leading-[1.4] text-muted-foreground">
              Leave the last day empty if you don’t know it.
            </p>
          )}
        </div>
      </SaveActions>
    </>
  );
}

function DateTile({
  ref,
  name,
  date,
  isChosen,
  isRefused,
  onChoose,
}: {
  readonly ref: React.Ref<HTMLButtonElement> | undefined;
  readonly name: string;
  readonly date: CalendarDate | undefined;
  readonly isChosen: boolean;
  readonly isRefused: boolean;
  readonly onChoose: () => void;
}) {
  return (
    <button
      ref={ref}
      type="button"
      aria-pressed={isChosen}
      className={cn(
        "flex h-15.5 min-w-0 flex-1 items-center gap-2 rounded-xl border-3 px-3.25 text-left",
        isChosen
          ? isRefused
            ? "border-destructive bg-card"
            : "border-ring bg-card"
          : "border-card-muted bg-card-muted",
      )}
      onClick={onChoose}
    >
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-xs font-extrabold text-muted-foreground">
          {name}
        </span>
        <span className="font-black whitespace-nowrap">
          {date ? monthDay(date) : "Not recorded"}
        </span>
      </span>
      {isChosen && isRefused && <RefusedBadge className="size-4.5 text-xs" />}
    </button>
  );
}
