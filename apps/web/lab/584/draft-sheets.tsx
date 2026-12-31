import type { Symptom } from "@bloom/domain";
import { cn } from "cn";
import { type ReactNode, useState } from "react";
import { Button } from "#ui/button";
import { Drawer, DrawerContent, DrawerTitle } from "#ui/drawer";
import { ChevronIcon } from "#ui/icons";
import { CountNote, SymptomDates } from "./draft-expand.tsx";
import { Section, SymptomIcon } from "./draft-insights.tsx";
import {
  datesOf,
  daysOf,
  groupBy,
  type RecordedPeriod,
  type SymptomRecord,
  yearOf,
} from "./history.ts";

function Sheet({
  title,
  isOpen,
  onClose,
  children,
}: {
  readonly title: string;
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly children: ReactNode;
}) {
  return (
    <Drawer open={isOpen} onOpenChange={onClose}>
      <DrawerContent
        size="full"
        className="pb-[max(1.25rem,var(--inset-bottom))]"
      >
        <div className="sticky top-0 z-10 flex shrink-0 items-center justify-between gap-3 rounded-t-3xl border-b border-border bg-background pt-3.5 pr-4 pb-2.5 pl-6">
          <DrawerTitle>{title}</DrawerTitle>
          <Button
            variant="secondary"
            size="compact"
            className="px-5 font-black"
            onClick={onClose}
          >
            Done
          </Button>
        </div>
        <div className="flex flex-col gap-5 px-5 pt-4">{children}</div>
      </DrawerContent>
    </Drawer>
  );
}

function Between({ before }: Pick<RecordedPeriod, "before">) {
  if (before === "first") return null;
  const isGap = before === "gap";
  return (
    <li className="flex min-h-9 items-center gap-3">
      <span aria-hidden="true" className="flex w-5 justify-center self-stretch">
        <span
          className={cn(
            "border-l-2",
            isGap
              ? "border-dotted border-muted-foreground"
              : "border-secondary",
          )}
        />
      </span>
      <span className="text-sm font-bold text-muted-foreground">
        {isGap ? "Incomplete history" : `${daysOf(before)} from start to start`}
      </span>
    </li>
  );
}

function TimelineRow({ period }: { readonly period: RecordedPeriod }) {
  return (
    <>
      <li className="flex min-h-11 items-center gap-3">
        <span aria-hidden="true" className="flex w-5 justify-center">
          <span
            className={cn(
              "size-3.5 rounded-full",
              period.end ? "bg-primary" : "border-3 border-primary bg-card",
            )}
          />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-extrabold">{datesOf(period)}</span>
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
      <Between before={period.before} />
    </>
  );
}

const rowClassName =
  "flex min-h-15.5 w-full items-center gap-3 px-3.5 py-2.5 text-left";

export function HistoryInSheet({
  history,
  isOpened = false,
}: {
  readonly history: readonly RecordedPeriod[];
  readonly isOpened?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(isOpened);
  const [latest] = history;
  if (!latest) return null;
  return (
    <Section id="period-history" title="Period history">
      <div className="rounded-xl bg-card shadow-card">
        <button
          type="button"
          className={rowClassName}
          onClick={() => {
            setIsOpen(true);
          }}
        >
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="font-extrabold">
              All {String(history.length)} periods
            </span>
            <span className="text-sm font-bold text-muted-foreground">
              Latest {datesOf(latest)}
            </span>
          </span>
          <span aria-hidden="true" className="text-muted-foreground">
            <ChevronIcon />
          </span>
        </button>
      </div>
      <Sheet
        title="Period history"
        isOpen={isOpen}
        onClose={() => {
          setIsOpen(false);
        }}
      >
        {groupBy(history, ({ start }) => yearOf(start)).map(
          ([year, periods]) => (
            <section key={year} className="flex flex-col gap-1.5">
              <h3 className="mx-1 text-xl font-black">{year}</h3>
              <ol className="rounded-xl bg-card px-3.5 py-2 shadow-card">
                {periods.map((period) => (
                  <TimelineRow key={period.start} period={period} />
                ))}
              </ol>
            </section>
          ),
        )}
      </Sheet>
    </Section>
  );
}

export function SymptomsInSheet({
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
      <ul className="rounded-xl bg-card shadow-card">
        {records.map(({ symptom, label, dates }) => (
          <li key={symptom} className="border-border not-first:border-t">
            <button
              type="button"
              className={rowClassName}
              onClick={() => {
                setOpen(symptom);
              }}
            >
              <SymptomIcon symptom={symptom} />
              <span className="flex-1 font-extrabold">{label}</span>
              <span className="text-md font-black">{daysOf(dates.length)}</span>
              <span aria-hidden="true" className="text-muted-foreground">
                <ChevronIcon />
              </span>
            </button>
          </li>
        ))}
      </ul>
      <CountNote />
      {record && (
        <Sheet
          title={record.label}
          isOpen
          onClose={() => {
            setOpen(undefined);
          }}
        >
          <p className="mx-1 text-lg font-extrabold">
            Logged on {daysOf(record.dates.length)}
          </p>
          <div className="flex flex-col gap-4 rounded-xl bg-card p-4 shadow-card">
            <SymptomDates record={record} />
          </div>
        </Sheet>
      )}
    </Section>
  );
}
