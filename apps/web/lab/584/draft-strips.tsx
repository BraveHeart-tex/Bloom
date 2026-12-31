import { cn } from "cn";
import { type ReactNode, useState } from "react";
import { Button } from "#ui/button";
import { BackIcon, ChevronIcon } from "#ui/icons";
import { CountNote } from "./draft-expand.tsx";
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

const longestCycle = 33;
const share = (days: number) => `${String((days / longestCycle) * 100)}%`;

function Years({
  years,
  shown,
  onShow,
}: {
  readonly years: readonly string[];
  readonly shown: number;
  readonly onShow: (shown: number) => void;
}) {
  if (years.length < 2) return null;
  const turns: readonly { name: string; to: number; icon: ReactNode }[] = [
    { name: "Previous year", to: shown + 1, icon: <BackIcon /> },
    { name: "Next year", to: shown - 1, icon: <ChevronIcon /> },
  ];
  return (
    <div className="flex items-center gap-1">
      {turns.map(({ name, to, icon }, index) => (
        <span key={name} className="flex items-center gap-1">
          {index === 1 && (
            <span role="status" className="text-lg font-extrabold">
              {years[shown]}
            </span>
          )}
          <Button
            variant="ghost"
            size="icon"
            aria-label={name}
            disabled={years[to] === undefined}
            onClick={() => {
              onShow(to);
            }}
          >
            {icon}
          </Button>
        </span>
      ))}
    </div>
  );
}

interface Strip {
  readonly period: RecordedPeriod;
  readonly cycle: number | "gap" | "current";
}

function StripRow({ period, cycle }: Strip) {
  const isCycle = typeof cycle === "number";
  return (
    <li className="flex flex-col gap-1.5 border-border px-4 py-2.5 not-first:border-t">
      <span className="flex items-baseline gap-2">
        <span className="font-extrabold">{datesOf(period)}</span>
        <span className="flex-1 text-sm font-bold text-muted-foreground">
          {period.days === undefined
            ? "Last day not recorded"
            : daysOf(period.days)}
        </span>
        {isCycle && (
          <span className="text-md font-black">{cycle}-day cycle</span>
        )}
      </span>
      <span
        aria-hidden="true"
        className={cn(
          "flex h-3 rounded-full",
          isCycle && "bg-secondary",
          cycle === "gap" &&
            "w-full border-2 border-dotted border-muted-foreground",
        )}
        style={isCycle ? { width: share(cycle) } : undefined}
      >
        <span
          className={cn(
            "h-full rounded-full",
            period.days === undefined
              ? "w-3 border-3 border-primary bg-card"
              : "bg-primary",
          )}
          style={
            period.days === undefined
              ? undefined
              : {
                  width: isCycle
                    ? share((period.days / cycle) * longestCycle)
                    : share(period.days),
                }
          }
        />
      </span>
      {cycle === "gap" && (
        <span className="text-sm font-bold text-muted-foreground">
          Incomplete history after this period
        </span>
      )}
    </li>
  );
}

export function StripHistory({
  history,
}: {
  readonly history: readonly RecordedPeriod[];
}) {
  const [shown, setShown] = useState(0);
  const strips = history.map((period, index): Strip => {
    const following = history[index - 1]?.before;
    return {
      period,
      cycle:
        following === undefined || following === "first"
          ? "current"
          : following,
    };
  });
  const years = groupBy(strips, ({ period }) => yearOf(period.start));
  return (
    <Section
      id="period-history"
      title="Period history"
      aside={
        <Years
          years={years.map(([year]) => year)}
          shown={shown}
          onShow={setShown}
        />
      }
    >
      <ol className="rounded-xl bg-card shadow-card">
        {years[shown]?.[1].map((strip) => (
          <StripRow key={strip.period.start} {...strip} />
        ))}
      </ol>
      <p className="mx-3.5 text-xs leading-[1.35] font-bold text-muted-foreground">
        Each bar runs from one recorded start to the one after it. The dark part
        is the period.
      </p>
    </Section>
  );
}

export function SymptomDays({
  records,
}: {
  readonly records: readonly SymptomRecord[];
}) {
  const [shown, setShown] = useState(0);
  const years = groupBy(
    records
      .flatMap(({ dates }) => dates)
      .toSorted()
      .reverse(),
    yearOf,
  ).map(([year]) => year);
  const year = years[shown];
  return (
    <Section
      id="symptoms"
      title="Symptoms"
      aside={<Years years={years} shown={shown} onShow={setShown} />}
    >
      {records.map(({ symptom, label, dates }) => {
        const inYear = dates.filter((day) => yearOf(day) === year);
        return (
          <section
            key={symptom}
            aria-labelledby={symptom}
            className="flex flex-col gap-3 rounded-2xl bg-card p-4 shadow-card"
          >
            <div className="flex items-center gap-3">
              <SymptomIcon symptom={symptom} />
              <h3 id={symptom} className="flex-1 font-extrabold">
                {label}
              </h3>
              <span className="text-md font-black">
                {daysOf(dates.length)} in all
              </span>
            </div>
            {inYear.length === 0 ? (
              <p className="text-sm font-bold text-muted-foreground">
                Nothing recorded in {year}
              </p>
            ) : (
              <dl className="flex flex-col gap-1.5">
                {groupBy(inYear, monthOf).map(([month, days]) => (
                  <div key={month} className="flex items-center gap-3">
                    <dt className="w-24 shrink-0 text-sm font-bold">{month}</dt>
                    <dd className="flex flex-wrap gap-1.5">
                      {[...days].reverse().map((day) => (
                        <span
                          key={day}
                          className="flex size-8 items-center justify-center rounded-full bg-butter text-sm font-extrabold"
                        >
                          {Number(day.slice(8))}
                        </span>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </section>
        );
      })}
      <CountNote />
    </Section>
  );
}
