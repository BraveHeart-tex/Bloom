import { cn } from "cn";
import { useState } from "react";
import { Button } from "#ui/button";
import { Section } from "./draft-insights.tsx";
import { ByYear, Card, Sheet } from "./draft-parts.tsx";
import {
  datesOf,
  daysOf,
  groupBy,
  type RecordedPeriod,
  yearOf,
} from "./history.ts";

const latestShown = 3;
const widestCycle = 35;

interface Cycle {
  readonly period: RecordedPeriod;
  readonly length: number | "gap" | "current";
}

const cyclesOf = (history: readonly RecordedPeriod[]) =>
  history.map((period, index): Cycle => {
    const after = history[index - 1]?.before;
    const isCurrent = after === undefined || after === "first";
    return { period, length: isCurrent ? "current" : after };
  });

const spokenLength = (length: Cycle["length"]) => {
  if (length === "current") return "";
  if (length === "gap") return ", then incomplete history";
  return `, ${daysOf(length)} from start to start`;
};

const spoken = ({ period, length }: Cycle) =>
  `${period.days === undefined ? "last day not recorded" : `period of ${daysOf(period.days)}`}${spokenLength(length)}`;

const widthOf = (days: number) => ({
  width: `${String((days / widestCycle) * 100)}%`,
});

function CycleRow({ cycle }: { readonly cycle: Cycle }) {
  const { period, length } = cycle;
  return (
    <li className="flex min-h-11 items-center gap-2">
      <span className="w-29 shrink-0 text-sm font-extrabold">
        {datesOf(period)}
      </span>
      <span className="sr-only">{spoken(cycle)}</span>
      <span aria-hidden="true" className="relative h-5 flex-1">
        {length !== "current" && (
          <span
            className={cn(
              "absolute inset-y-0 left-0 rounded-full",
              length === "gap"
                ? "w-full border-2 border-dotted border-muted-foreground"
                : "bg-secondary",
            )}
            style={length === "gap" ? undefined : widthOf(length)}
          />
        )}
        <span
          className={cn(
            "absolute inset-y-0 left-0 flex min-w-5 items-center justify-center rounded-full text-xs font-black",
            period.days === undefined
              ? "border-2 border-primary bg-card text-accent-foreground"
              : "bg-primary text-primary-foreground",
          )}
          style={period.days === undefined ? undefined : widthOf(period.days)}
        >
          {period.days ?? "?"}
        </span>
      </span>
      <span
        aria-hidden="true"
        className="w-6 shrink-0 text-right text-md font-black"
      >
        {length === "gap" && "?"}
        {typeof length === "number" && length}
      </span>
    </li>
  );
}

function Key({ cycles }: { readonly cycles: readonly Cycle[] }) {
  const entries = [
    { name: "Period days", swatch: "bg-primary", isShown: true },
    { name: "Cycle days", swatch: "bg-secondary", isShown: true },
    {
      name: "Last day not recorded",
      swatch: "border-2 border-primary bg-card",
      isShown: cycles.some(({ period }) => !period.end),
    },
    {
      name: "Incomplete history",
      swatch: "border-2 border-dotted border-muted-foreground",
      isShown: cycles.some(({ length }) => length === "gap"),
    },
  ].filter(({ isShown }) => isShown);
  return (
    <ul
      aria-hidden="true"
      className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs font-bold text-muted-foreground"
    >
      {entries.map(({ name, swatch }) => (
        <li key={name} className="flex items-center gap-1.5">
          <span className={cn("h-3 w-4.5 rounded-full", swatch)} />
          {name}
        </li>
      ))}
    </ul>
  );
}

function CycleCard({ cycles }: { readonly cycles: readonly Cycle[] }) {
  return (
    <Card className="flex flex-col gap-2 px-4 pt-2 pb-3.5">
      <ol>
        {cycles.map((cycle) => (
          <CycleRow key={cycle.period.start} cycle={cycle} />
        ))}
      </ol>
      <Key cycles={cycles} />
    </Card>
  );
}

export function PeriodHistory({
  history,
  isOpened = false,
  yearAtFirst = 0,
}: {
  readonly history: readonly RecordedPeriod[];
  readonly isOpened?: boolean;
  readonly yearAtFirst?: number;
}) {
  const [isOpen, setIsOpen] = useState(isOpened);
  const cycles = cyclesOf(history);
  const years = groupBy(cycles, ({ period }) => yearOf(period.start));
  const inYear = (year: string) =>
    years.find(([name]) => name === year)?.[1] ?? [];
  return (
    <Section
      id="period-history"
      title="Latest periods"
      aside={
        history.length > latestShown && (
          <Button
            variant="link"
            size="compact"
            className="-my-2 -mr-3"
            onClick={() => {
              setIsOpen(true);
            }}
          >
            See all {history.length}
          </Button>
        )
      }
    >
      <CycleCard cycles={cycles.slice(0, latestShown)} />
      <Sheet
        title="Period history"
        isOpen={isOpen}
        onClose={() => {
          setIsOpen(false);
        }}
      >
        <ByYear
          years={years.map(([year]) => year)}
          shownAtFirst={yearAtFirst}
          noteOf={(year) => {
            const count = inYear(year).length;
            return `${String(count)} ${count === 1 ? "period" : "periods"}`;
          }}
        >
          {(year) => <CycleCard cycles={inYear(year)} />}
        </ByYear>
      </Sheet>
    </Section>
  );
}
