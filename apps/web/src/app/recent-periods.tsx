import {
  compareCalendarDates,
  periodDuration,
  type summarizeCycles,
} from "@bloom/domain";
import type { Period } from "@bloom/domain";
import { cn } from "cn";
import { useState } from "react";
import { Button } from "#ui/button";
import { dateRange, daysText, monthDay } from "./dates.ts";
import { gapOutline } from "./gap-swatch.tsx";
import { HistorySheet } from "./history-sheet.tsx";

const latestShown = 3;
const leastFullWidth = 35;
const unknownEndOutline = "border-2 border-primary bg-card";

interface Line {
  readonly period: Period;
  readonly periodDays: number | undefined;
  readonly cycle: number | "gap" | undefined;
}

export function RecentPeriods({
  periods,
  cycles,
}: {
  readonly periods: readonly Period[];
  readonly cycles: ReturnType<typeof summarizeCycles>;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const lines = linesOf(periods, cycles);
  return (
    <section
      aria-labelledby="recent-periods"
      className="-mx-1 flex flex-col gap-2.5 self-stretch"
    >
      <div className="mx-1 flex items-center justify-between gap-3">
        <h2 id="recent-periods" className="text-xl font-black">
          Recent periods
        </h2>
        {lines.length > latestShown && (
          <Button
            variant="link"
            size="compact"
            className="-my-2 -mr-3"
            onClick={() => {
              setIsOpen(true);
            }}
          >
            See all
          </Button>
        )}
      </div>
      <PeriodLines lines={lines.slice(0, latestShown)} />
      <HistorySheet
        title="All periods"
        isOpen={isOpen}
        onClose={() => {
          setIsOpen(false);
        }}
        years={[...new Set(lines.map(yearOf))]}
      >
        {(year) => (
          <PeriodLines lines={lines.filter((line) => yearOf(line) === year)} />
        )}
      </HistorySheet>
    </section>
  );
}

function linesOf(
  periods: readonly Period[],
  { values, excluded }: ReturnType<typeof summarizeCycles>,
): readonly Line[] {
  const cycles = new Map<string | undefined, Line["cycle"]>([
    ...values.map(({ from, days }) => [from, days] as const),
    ...excluded.map(({ from }) => [from, "gap"] as const),
  ]);
  return periods
    .map((period) => ({
      period,
      periodDays: periodDuration(period),
      cycle: cycles.get(period.start),
    }))
    .sort((left, right) =>
      compareCalendarDates(right.period.start, left.period.start),
    );
}

const yearOf = ({ period }: Line) => period.start.slice(0, 4);

function PeriodLines({ lines }: { readonly lines: readonly Line[] }) {
  const fullWidth = Math.max(
    leastFullWidth,
    ...lines.map(({ cycle }) => (typeof cycle === "number" ? cycle : 0)),
  );
  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-card px-4 pt-2 pb-3.5 shadow-card">
      <ol>
        {lines.map((line) => (
          <PeriodLine
            key={line.period.start}
            line={line}
            fullWidth={fullWidth}
          />
        ))}
      </ol>
      <Key lines={lines} />
    </div>
  );
}

function PeriodLine({
  line: { period, periodDays, cycle },
  fullWidth,
}: {
  readonly line: Line;
  readonly fullWidth: number;
}) {
  const { start, end } = period;
  const widthOf = (days: number) => ({
    width: `${String((days / fullWidth) * 100)}%`,
  });
  return (
    <li className="flex min-h-11 items-center gap-2">
      <span className="w-29 shrink-0 text-sm font-extrabold">
        {end ? dateRange(start, end, "short") : monthDay(start, "short")}
      </span>
      <span className="sr-only">
        {periodDays === undefined
          ? "no end date"
          : `period of ${daysText(periodDays)}`}
        {cycle === "gap" && ", then a history gap"}
        {typeof cycle === "number" &&
          `, ${daysText(cycle)} from start to start`}
      </span>
      <span aria-hidden="true" className="relative h-5 flex-1">
        {cycle !== undefined && (
          <span
            className={cn(
              "absolute inset-y-0 left-0 rounded-full",
              cycle === "gap" ? ["w-full", gapOutline] : "bg-secondary",
            )}
            style={cycle === "gap" ? undefined : widthOf(cycle)}
          />
        )}
        <span
          className={cn(
            "absolute inset-y-0 left-0 flex max-w-full min-w-5 items-center justify-center rounded-full text-xs font-black",
            periodDays === undefined
              ? [unknownEndOutline, "text-accent-foreground"]
              : "bg-primary text-primary-foreground",
          )}
          style={periodDays === undefined ? undefined : widthOf(periodDays)}
        >
          {periodDays ?? "?"}
        </span>
      </span>
      <span
        aria-hidden="true"
        className="w-6 shrink-0 text-right text-md font-black"
      >
        {cycle === "gap" ? "?" : cycle}
      </span>
    </li>
  );
}

function Key({ lines }: { readonly lines: readonly Line[] }) {
  const entries = [
    { name: "Period", swatch: "bg-primary", isShown: true },
    { name: "Cycle", swatch: "bg-secondary", isShown: true },
    {
      name: "No end date",
      swatch: unknownEndOutline,
      isShown: lines.some(({ periodDays }) => periodDays === undefined),
    },
    {
      name: "History gap",
      swatch: gapOutline,
      isShown: lines.some(({ cycle }) => cycle === "gap"),
    },
  ];
  return (
    <ul
      aria-hidden="true"
      className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs font-bold text-muted-foreground"
    >
      {entries
        .filter(({ isShown }) => isShown)
        .map(({ name, swatch }) => (
          <li key={name} className="flex items-center gap-1.5">
            <span className={cn("h-3 w-4.5 rounded-full", swatch)} />
            {name}
          </li>
        ))}
    </ul>
  );
}
