import type { CalendarDate, DailyObservation, Period } from "@bloom/domain";
import { cn } from "cn";
import type { MouseEvent, ReactNode } from "react";
import { Button } from "#ui/button";
import { Companion } from "#ui/companion";
import { HistoryPlaceholder } from "#ui/history-placeholder";
import { EggIcon, PossibleSpottingIcon } from "#ui/icons";
import { dateRange, monthDay, weekdayDate } from "./dates.ts";
import type { Choice } from "./day-choices.tsx";
import { flows, spottings, symptomTiles } from "./day-logging.tsx";
import { discharges, energies, moods } from "./day-rows.tsx";
import { expectedStrip, fertileBand, lateStrip } from "./marks-link.tsx";

interface DayEntries {
  readonly period: Period | undefined;
  readonly isIncomplete: boolean;
  readonly observation: DailyObservation | undefined;
  readonly hasEncounter: boolean;
}

export interface HeadsUp {
  readonly reason: string | undefined;
}

export type CycleEstimate = "ovulation" | "fertile";

const cycleEstimates = {
  ovulation: { name: "Estimated ovulation", drawing: <EggIcon /> },
  fertile: {
    name: "Estimated fertile window",
    drawing: <span className={cn("h-3 w-4.5 rounded-full", fertileBand)} />,
  },
} satisfies Record<CycleEstimate, unknown>;

interface DayCardProps extends DayEntries {
  readonly day: CalendarDate;
  readonly today: CalendarDate;
  readonly cycleEstimate: CycleEstimate | undefined;
  readonly expected: Required<Period> | undefined;
  readonly isLate: boolean;
  readonly headsUp: HeadsUp | undefined;
  readonly onOpen: (opener: HTMLButtonElement) => void;
}

const labelsOf = <Value extends string>(
  choices: readonly Choice<Value>[],
  isChosen: (value: Value) => boolean,
) =>
  choices
    .filter(({ value }) => isChosen(value))
    .map(({ label }) => label)
    .join(", ");

const rowsOf = ({
  period,
  isIncomplete,
  observation: seen,
  hasEncounter,
}: DayEntries) =>
  [
    {
      name: "Period",
      value:
        period && dateRange(period.start, period.end ?? period.start, "short"),
    },
    { name: "History", value: isIncomplete && "Incomplete" },
    { name: "Flow", value: labelsOf(flows, (flow) => flow === seen?.flow) },
    {
      name: "Spotting",
      value: labelsOf(spottings, (spotting) => spotting === seen?.spotting),
    },
    {
      name: "Symptoms",
      value: labelsOf(
        symptomTiles,
        (symptom) => seen?.symptoms?.[symptom] !== undefined,
      ),
    },
    {
      name: "Mood",
      value: labelsOf(moods, (mood) => seen?.mood?.includes(mood) === true),
    },
    {
      name: "Energy",
      value: labelsOf(energies, (energy) => energy === seen?.energy),
    },
    {
      name: "Discharge",
      value: labelsOf(discharges, (discharge) =>
        (seen?.discharge ?? []).some((one) => one === discharge),
      ),
    },
    { name: "Intimacy", value: hasEncounter && "Recorded" },
  ].filter(({ value }) => value);

export function DayCard({
  day,
  today,
  cycleEstimate,
  expected,
  isLate,
  headsUp,
  onOpen,
  ...entries
}: DayCardProps) {
  const rows = rowsOf(entries);
  const isEmpty = rows.length === 0;
  const open = ({ currentTarget }: MouseEvent<HTMLButtonElement>) => {
    onOpen(currentTarget);
  };
  const estimates = (cycleEstimate ?? expected ?? headsUp ?? isLate) && (
    <ul className="flex flex-col gap-2">
      {cycleEstimate && <Estimate {...cycleEstimates[cycleEstimate]} />}
      {expected && (
        <Estimate
          name="Expected period"
          detail={dateRange(expected.start, expected.end, "short")}
          drawing={
            <span className={cn("h-3 w-4.5 rounded-full", expectedStrip)} />
          }
        />
      )}
      {isLate && (
        <Estimate
          name="Late period"
          detail={`Expected ${monthDay(day, "short")}`}
          drawing={<span className={cn("h-3 w-4.5 rounded-full", lateStrip)} />}
        />
      )}
      {headsUp && (
        <Estimate
          name="Spotting possible"
          detail={headsUp.reason}
          drawing={<PossibleSpottingIcon />}
        />
      )}
    </ul>
  );
  if (isEmpty && day <= today) {
    const isToday = day === today;
    return (
      <section
        aria-labelledby="selected-day"
        className="-mx-2.5 flex flex-col gap-2 self-stretch rounded-2xl bg-card px-4.5 pt-1.5 pb-3.5 text-card-foreground shadow-card"
      >
        <div className="-ml-1.5 flex items-center gap-3 pt-1.5">
          <Companion pose="waving" className="size-28 shrink-0" />
          <div className="flex flex-1 flex-col items-start gap-2.5">
            <h2 id="selected-day" className="text-xl leading-[1.3] font-black">
              {isToday ? "Nothing logged today" : "Nothing logged"}
            </h2>
            <Button size="compact" className="px-5 font-black" onClick={open}>
              {isToday ? "Log today" : `Log ${monthDay(day)}`}
            </Button>
          </div>
        </div>
        {estimates}
      </section>
    );
  }
  return (
    <section
      aria-labelledby="selected-day"
      className="-mx-2.5 flex flex-col gap-2 self-stretch rounded-2xl bg-card px-4.5 pt-1.5 pb-3.5 text-card-foreground shadow-card"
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
      {!isEmpty && (
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-md">
          {rows.map(({ name, value }) => (
            <div key={name} className="contents">
              <dt className="font-semibold text-muted-foreground">{name}</dt>
              <dd className="font-extrabold">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {estimates}
      {day > today && (
        <p className="text-sm leading-[1.45] text-muted-foreground">
          You can log this day from {monthDay(day)}.
        </p>
      )}
    </section>
  );
}

function Estimate({
  name,
  detail,
  drawing,
}: {
  readonly name: string;
  readonly detail?: string | undefined;
  readonly drawing: ReactNode;
}) {
  return (
    <li className="flex gap-2.5 text-md leading-[1.45]">
      <span
        aria-hidden="true"
        className="flex h-5.5 w-4.5 shrink-0 items-center justify-center"
      >
        {drawing}
      </span>
      <div>
        <p className="font-bold">{name}</p>
        {detail && <p className="text-sm text-muted-foreground">{detail}</p>}
      </div>
    </li>
  );
}

export function DayCardPlaceholder() {
  return (
    <HistoryPlaceholder className="-mx-2.5 h-34 self-stretch rounded-2xl bg-card shadow-card" />
  );
}
