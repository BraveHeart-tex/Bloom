import type { Symptom } from "@bloom/domain";
import { useState } from "react";
import { ChevronIcon } from "#ui/icons";
import { monthDay } from "../../src/app/dates.ts";
import { Section, SymptomIcon } from "./draft-insights.tsx";
import { ByYear, Card, Sheet } from "./draft-parts.tsx";
import {
  daysOf,
  groupBy,
  monthOf,
  type SymptomRecord,
  yearOf,
} from "./history.ts";

function SymptomYear({
  record,
  year,
}: {
  readonly record: SymptomRecord;
  readonly year: string;
}) {
  const inYear = record.dates.filter((day) => yearOf(day) === year);
  return (
    <Card className="px-4 py-2">
      <dl>
        {groupBy(inYear, monthOf).map(([month, days]) => (
          <div key={month} className="flex min-h-11 items-center gap-3 py-1">
            <dt className="w-24 shrink-0 font-bold">{month}</dt>
            <dd className="flex flex-wrap gap-1.5">
              {[...days].reverse().map((day) => (
                <span
                  key={day}
                  className="flex size-9 items-center justify-center rounded-full bg-butter text-md font-extrabold"
                >
                  {Number(day.slice(8))}
                </span>
              ))}
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

export function Symptoms({
  records,
  opened,
}: {
  readonly records: readonly SymptomRecord[];
  readonly opened?: Symptom;
}) {
  const [open, setOpen] = useState(opened);
  const record = records.find(({ symptom }) => symptom === open);
  return (
    <Section id="symptoms" title="Symptoms">
      <Card>
        <ul>
          {records.map(({ symptom, label, dates: [latest, ...earlier] }) => (
            <li key={symptom} className="border-border not-first:border-t">
              <button
                type="button"
                className="flex min-h-15.5 w-full items-center gap-3 px-3.5 py-2.5 text-left"
                onClick={() => {
                  setOpen(symptom);
                }}
              >
                <SymptomIcon symptom={symptom} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="font-extrabold">{label}</span>
                  {latest && (
                    <span className="text-sm font-bold text-muted-foreground">
                      Latest {monthDay(latest, "short")}
                    </span>
                  )}
                </span>
                <span className="text-md font-black">
                  {daysOf(earlier.length + 1)}
                </span>
                <span aria-hidden="true" className="text-muted-foreground">
                  <ChevronIcon />
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Card>
      {record && (
        <Sheet
          title={record.label}
          isOpen
          onClose={() => {
            setOpen(undefined);
          }}
        >
          <ByYear
            years={groupBy(record.dates, yearOf).map(([year]) => year)}
            noteOf={(year) =>
              `Logged on ${daysOf(record.dates.filter((day) => yearOf(day) === year).length)}`
            }
          >
            {(year) => <SymptomYear record={record} year={year} />}
          </ByYear>
        </Sheet>
      )}
    </Section>
  );
}
