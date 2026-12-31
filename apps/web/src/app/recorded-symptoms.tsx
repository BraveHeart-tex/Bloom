import { formatCalendarDate } from "@bloom/domain";
import type { CalendarDate } from "@bloom/domain";
import { useState } from "react";
import { ChevronIcon } from "#ui/icons";
import type { RecordedSymptoms as Recorded } from "../local";
import { dateText, daysText } from "./dates.ts";
import { symptomTiles } from "./day-logging.tsx";
import { HistorySheet } from "./history-sheet.tsx";

type Summary = Recorded["symptoms"][number];
type SymptomTile = (typeof symptomTiles)[number];

export function RecordedSymptoms({
  symptoms,
  today,
}: {
  readonly symptoms: readonly Summary[];
  readonly today: CalendarDate;
}) {
  return (
    <section
      aria-labelledby="symptoms"
      className="-mx-1 flex flex-col gap-2.5 self-stretch"
    >
      <h2 id="symptoms" className="mx-1 text-xl font-black">
        Symptoms
      </h2>
      {symptoms.length === 0 ? (
        <p className="mx-1 font-semibold text-muted-foreground">
          Symptoms you log will show up here.
        </p>
      ) : (
        <ul className="rounded-2xl bg-card shadow-card">
          {symptomTiles.map((tile) => {
            const summary = symptoms.find(
              ({ symptom }) => symptom === tile.value,
            );
            return (
              summary && (
                <SymptomRow
                  key={tile.value}
                  tile={tile}
                  summary={summary}
                  today={today}
                />
              )
            );
          })}
        </ul>
      )}
    </section>
  );
}

function SymptomRow({
  tile: { label, icon },
  summary: { dates, count },
  today,
}: {
  readonly tile: SymptomTile;
  readonly summary: Summary;
  readonly today: CalendarDate;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const latest = dates.at(-1);
  const inYear = (year: string) =>
    dates.filter((date) => date.startsWith(year));
  return (
    <li className="border-border not-first:border-t">
      <button
        type="button"
        className="flex min-h-15.5 w-full items-center gap-3 px-3.5 py-2.5 text-left"
        onClick={() => {
          setIsOpen(true);
        }}
      >
        <span
          aria-hidden="true"
          className="flex size-9 shrink-0 items-center justify-center rounded-sm bg-butter text-butter-foreground [&_svg]:size-6"
        >
          {icon}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-extrabold">{label}</span>
          {latest !== undefined && (
            <span className="text-sm font-bold text-muted-foreground">
              Last logged {dateText(latest, today)}
            </span>
          )}
        </span>
        <span className="text-md font-black">{daysText(count)}</span>
        <span aria-hidden="true" className="text-muted-foreground">
          <ChevronIcon />
        </span>
      </button>
      <HistorySheet
        title={label}
        isOpen={isOpen}
        onClose={() => {
          setIsOpen(false);
        }}
        years={newestFirst(dates.map((date) => date.slice(0, 4)))}
        noteOf={(year) => daysText(inYear(year).length)}
      >
        {(year) => <DatesByMonth dates={inYear(year)} />}
      </HistorySheet>
    </li>
  );
}

const newestFirst = (oldestFirst: readonly string[]) =>
  [...new Set(oldestFirst)].reverse();

const monthName = (date: CalendarDate) =>
  formatCalendarDate(date, { month: "long" });

function DatesByMonth({ dates }: { readonly dates: readonly CalendarDate[] }) {
  return (
    <dl className="rounded-2xl bg-card px-4 py-2 shadow-card">
      {newestFirst(dates.map(monthName)).map((month) => (
        <div key={month} className="flex min-h-11 items-center gap-3 py-1">
          <dt className="w-24 shrink-0 font-bold">{month}</dt>
          <dd>
            <ul className="flex flex-wrap gap-1.5">
              {dates
                .filter((date) => monthName(date) === month)
                .map((date) => (
                  <li
                    key={date}
                    className="flex size-9 items-center justify-center rounded-full bg-butter text-md font-extrabold"
                  >
                    {Number(date.slice(8))}
                  </li>
                ))}
            </ul>
          </dd>
        </div>
      ))}
    </dl>
  );
}
