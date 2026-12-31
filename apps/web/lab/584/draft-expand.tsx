import type { Symptom } from "@bloom/domain";
import { cn } from "cn";
import { useState } from "react";
import { Button } from "#ui/button";
import { ChevronIcon } from "#ui/icons";
import { Section, SymptomIcon } from "./draft-insights.tsx";
import {
  datesOf,
  daysOf,
  groupBy,
  monthOf,
  type RecordedPeriod,
  type SymptomRecord,
  yearOf,
} from "./history.ts";

const shownAtFirst = 6;

const intervalText = ({ before }: RecordedPeriod) => {
  if (before === "first") return undefined;
  if (before === "gap") return "Incomplete history before this period";
  return `Started ${daysOf(before)} after the one before`;
};

function PeriodRow({ period }: { readonly period: RecordedPeriod }) {
  const interval = intervalText(period);
  return (
    <li className="flex min-h-15.5 items-center gap-3 border-border px-4 py-2.5 not-first:border-t">
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="font-extrabold">{datesOf(period)}</span>
        {interval && (
          <span className="text-sm font-bold text-muted-foreground">
            {interval}
          </span>
        )}
        {!period.end && (
          <span className="text-sm font-bold text-muted-foreground">
            Last day not recorded
          </span>
        )}
      </span>
      {period.days !== undefined && (
        <span className="text-md font-black">{daysOf(period.days)}</span>
      )}
    </li>
  );
}

export function ExpandingHistory({
  history,
  isAllShown = false,
}: {
  readonly history: readonly RecordedPeriod[];
  readonly isAllShown?: boolean;
}) {
  const [isAll, setIsAll] = useState(isAllShown);
  const canExpand = history.length > shownAtFirst + 1;
  const shown = canExpand && !isAll ? history.slice(0, shownAtFirst) : history;
  const years = groupBy(shown, ({ start }) => yearOf(start));
  return (
    <Section id="period-history" title="Period history">
      {years.map(([year, periods]) => (
        <div key={year} className="flex flex-col gap-1.5">
          {years.length > 1 && (
            <h3 className="mx-1 text-md font-black text-muted-foreground">
              {year}
            </h3>
          )}
          <ul className="rounded-xl bg-card shadow-card">
            {periods.map((period) => (
              <PeriodRow key={period.start} period={period} />
            ))}
          </ul>
        </div>
      ))}
      {canExpand && (
        <Button
          variant="ghost"
          size="compact"
          aria-expanded={isAll}
          className="self-center"
          onClick={() => {
            setIsAll(!isAll);
          }}
        >
          {isAll ? "Show fewer" : `Show all ${String(history.length)} periods`}
        </Button>
      )}
    </Section>
  );
}

export function SymptomDates({ record }: { readonly record: SymptomRecord }) {
  const years = groupBy(record.dates, yearOf);
  return years.map(([year, dates]) => (
    <div key={year} className="flex flex-col gap-1">
      <h3 className="text-sm font-black text-muted-foreground">{year}</h3>
      <dl className="flex flex-col gap-1">
        {groupBy(dates, monthOf).map(([month, days]) => (
          <div key={month} className="flex gap-3">
            <dt className="w-24 shrink-0 font-bold">{month}</dt>
            <dd className="font-extrabold">
              {days
                .map((day) => Number(day.slice(8)))
                .reverse()
                .join(", ")}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  ));
}

export function ExpandingSymptoms({
  records,
  opened,
}: {
  readonly records: readonly SymptomRecord[];
  readonly opened?: Symptom;
}) {
  const [open, setOpen] = useState(opened);
  return (
    <Section id="symptoms" title="Symptoms">
      <ul className="rounded-xl bg-card shadow-card">
        {records.map((record) => {
          const isOpen = open === record.symptom;
          const panel = `dates-${record.symptom}`;
          return (
            <li
              key={record.symptom}
              className="border-border not-first:border-t"
            >
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={panel}
                className="flex min-h-15.5 w-full items-center gap-3 px-3.5 py-2.5 text-left"
                onClick={() => {
                  setOpen(isOpen ? undefined : record.symptom);
                }}
              >
                <SymptomIcon symptom={record.symptom} />
                <span className="flex-1 font-extrabold">{record.label}</span>
                <span className="text-md font-black">
                  {daysOf(record.dates.length)}
                </span>
                <span
                  aria-hidden="true"
                  className={cn(
                    "text-muted-foreground",
                    isOpen ? "-rotate-90" : "rotate-90",
                  )}
                >
                  <ChevronIcon />
                </span>
              </button>
              <div
                id={panel}
                hidden={!isOpen}
                className="flex flex-col gap-3 pr-3.5 pb-4 pl-15.5 [&[hidden]]:hidden"
              >
                <SymptomDates record={record} />
              </div>
            </li>
          );
        })}
      </ul>
      <CountNote />
    </Section>
  );
}

export function CountNote() {
  return (
    <p className="mx-3.5 text-xs leading-[1.35] font-bold text-muted-foreground">
      Counts only the days you logged each symptom.
    </p>
  );
}
