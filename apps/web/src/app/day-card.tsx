import type { CalendarDate, DailyObservation, Period } from "@bloom/domain";
import type { MouseEvent } from "react";
import { Button } from "#ui/button";
import { Companion } from "#ui/companion";
import { HistoryPlaceholder } from "#ui/history-placeholder";
import { PossibleSpottingIcon } from "#ui/icons";
import { dateRange, monthDay, weekdayDate } from "./dates.ts";
import type { Choice } from "./day-choices.tsx";
import { flows, spottings, symptomTiles } from "./day-logging.tsx";
import { discharges, energies, moods } from "./day-rows.tsx";

interface DayEntries {
  readonly period: Period | undefined;
  readonly isIncomplete: boolean;
  readonly observation: DailyObservation | undefined;
  readonly hasEncounter: boolean;
}

interface DayCardProps extends DayEntries {
  readonly day: CalendarDate;
  readonly today: CalendarDate;
  readonly endBeforeSpotting: CalendarDate | undefined;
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
  endBeforeSpotting,
  onOpen,
  ...entries
}: DayCardProps) {
  const rows = rowsOf(entries);
  const isEmpty = rows.length === 0;
  const open = ({ currentTarget }: MouseEvent<HTMLButtonElement>) => {
    onOpen(currentTarget);
  };
  const headsUp = endBeforeSpotting && (
    <SpottingHeadsUp periodEnd={endBeforeSpotting} />
  );
  if (isEmpty && day <= today) {
    const isToday = day === today;
    return (
      <section
        aria-labelledby="selected-day"
        className="-mx-2.5 flex items-center gap-3 self-stretch rounded-2xl bg-card pt-3 pr-4.5 pb-3.5 pl-3 text-card-foreground shadow-card"
      >
        <Companion pose="waving" className="size-28 shrink-0" />
        <div className="flex flex-1 flex-col items-start gap-2.5">
          <h2 id="selected-day" className="text-xl leading-[1.3] font-black">
            {isToday ? "Nothing logged today" : "Nothing logged"}
          </h2>
          {headsUp}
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
      {headsUp}
      {day > today && (
        <p className="text-sm leading-[1.45] text-muted-foreground">
          You can log this day from {monthDay(day)}.
        </p>
      )}
    </section>
  );
}

function SpottingHeadsUp({ periodEnd }: { readonly periodEnd: CalendarDate }) {
  return (
    <div className="flex items-center gap-2.5 text-sm leading-[1.45] text-muted-foreground">
      <PossibleSpottingIcon />
      <div>
        <p className="font-extrabold">Spotting possible</p>
        <p>Your period ended {monthDay(periodEnd, "short")}.</p>
      </div>
    </div>
  );
}

export function DayCardPlaceholder() {
  return (
    <HistoryPlaceholder className="-mx-2.5 h-34 self-stretch rounded-2xl bg-card shadow-card" />
  );
}
