import {
  addDays,
  compareCalendarDates,
  formatCalendarDate,
  summarizeCycles,
  summarizePeriodDurations,
} from "@bloom/domain";
import type { CalendarDate } from "@bloom/domain";
import { cn } from "cn";
import type { ReactNode } from "react";
import { Companion } from "#ui/companion";
import { HistoryPlaceholder } from "#ui/history-placeholder";
import { CalendarIcon, MediumFlowIcon } from "#ui/icons";
import type {
  AccountSession,
  PeriodHistory,
  RecordedSymptoms as Symptoms,
} from "../local";
import { FailureMessage } from "./access-screens.tsx";
import {
  dateText,
  daysText,
  monthDay,
  useToday,
  yearUnlessCurrent,
} from "./dates.ts";
import { gapOutline } from "./gap-swatch.tsx";
import type { History } from "./history.ts";
import { RecentPeriods } from "./recent-periods.tsx";
import { RecordedSymptoms } from "./recorded-symptoms.tsx";

type Cycles = ReturnType<typeof summarizeCycles>;
type Durations = ReturnType<typeof summarizePeriodDurations>;

const chartedCycles = 6;

export function Insights({
  account,
  history: { periods, symptoms },
}: {
  readonly account: Pick<AccountSession, "today">;
  readonly history: Pick<History, "periods" | "symptoms">;
}) {
  const today = useToday(account);
  const reads = [periods, symptoms];
  if (reads.some(({ kind }) => kind === "fenced")) return null;
  if (reads.some(({ kind }) => kind === "storage-failed"))
    return <FailureMessage failure="storage-failed" />;
  return (
    <>
      <div className="flex min-h-14 items-center">
        <h1 className="narrow:text-4xl">Insights</h1>
      </div>
      {periods.kind === "read" && symptoms.kind === "read" ? (
        <Recorded
          history={periods.value}
          symptoms={symptoms.value.symptoms}
          today={today}
        />
      ) : (
        <InsightsPending />
      )}
    </>
  );
}

function InsightsPending() {
  return (
    <>
      <div
        aria-hidden="true"
        className="-mx-1 flex flex-col self-stretch rounded-3xl bg-blush p-5"
      >
        <HistoryPlaceholder className="mt-0.5 h-4 w-22.5 bg-card/75" />
        <HistoryPlaceholder className="mt-2.5 h-11.5 w-56 bg-card/75" />
        <HistoryPlaceholder className="mt-2 h-4 w-75 max-w-full bg-card/75" />
        <HistoryPlaceholder className="mt-4.25 h-46.5 rounded-xl bg-card/70" />
      </div>
      <div aria-hidden="true" className="-mx-1 flex gap-3 self-stretch">
        {[0, 1].map((tile) => (
          <div
            key={tile}
            className="h-38.5 min-w-0 flex-1 rounded-2xl bg-card p-4 shadow-card"
          >
            <HistoryPlaceholder className="size-9 rounded-sm" />
            <HistoryPlaceholder className="mt-3 h-3.5 w-24" />
            <HistoryPlaceholder className="mt-3 h-6.5 w-18" />
            <HistoryPlaceholder className="mt-1.5 h-3.25 w-20.5" />
          </div>
        ))}
      </div>
    </>
  );
}

function Recorded({
  history,
  symptoms,
  today,
}: {
  readonly history: PeriodHistory;
  readonly symptoms: Symptoms["symptoms"];
  readonly today: CalendarDate;
}) {
  const hasPeriods = history.periods.length > 0;
  const hasSymptoms = symptoms.length > 0;
  return (
    <>
      {hasPeriods ? (
        <Summaries history={history} today={today} />
      ) : (
        <NoPeriods hasSymptoms={hasSymptoms} />
      )}
      {(hasPeriods || hasSymptoms) && (
        <RecordedSymptoms symptoms={symptoms} today={today} />
      )}
    </>
  );
}

function Summaries({
  history: { periods, gaps },
  today,
}: {
  readonly history: PeriodHistory;
  readonly today: CalendarDate;
}) {
  const cycles = summarizeCycles(periods, gaps);
  const durations = summarizePeriodDurations(periods, today);
  const earliest = periods
    .map(({ start }) => start)
    .sort(compareCalendarDates)[0];
  const hasAverage = cycles.average !== undefined;
  return (
    <>
      <section
        aria-labelledby="cycle-length"
        className={cn(
          "-mx-1 flex flex-col self-stretch rounded-3xl bg-blush p-5",
          hasAverage ? "gap-4" : "gap-1.5",
        )}
      >
        {hasAverage ? (
          <CycleAverage cycles={cycles} />
        ) : (
          <CycleList cycles={cycles} today={today} />
        )}
      </section>
      <div className="-mx-1 flex gap-3 self-stretch empty:hidden">
        {durations.count > 0 && (
          <Tile
            id="period-length"
            name="Period length"
            {...durationText(durations)}
            icon={<MediumFlowIcon />}
            iconClassName="bg-butter text-butter-foreground"
          />
        )}
        {hasAverage && earliest !== undefined && (
          <Tile
            id="periods-logged"
            name="Periods logged"
            value={String(periods.length)}
            note={`Since ${formatCalendarDate(earliest, {
              month: "long",
              ...yearUnlessCurrent(earliest, today),
            })}`}
            icon={<CalendarIcon />}
            iconClassName="bg-mint text-mint-foreground"
          />
        )}
      </div>
      {!hasAverage && (
        <div className="-mx-1 flex items-center gap-2.25 self-stretch rounded-2xl bg-card py-3 pr-4.5 pl-1.25 shadow-card">
          <Companion pose="watering" className="h-25.75 w-35" />
          <p className="leading-[1.4] font-extrabold">
            Keep logging. More appears here as your history grows.
          </p>
        </div>
      )}
      <NotCounted cycles={cycles} durations={durations} today={today} />
      <RecentPeriods periods={periods} cycles={cycles} />
    </>
  );
}

function NoPeriods({ hasSymptoms }: { readonly hasSymptoms: boolean }) {
  return (
    <section
      aria-labelledby="no-periods"
      className={cn(
        "-mx-1 flex flex-col items-center gap-3 self-stretch rounded-3xl bg-blush px-5 text-center",
        hasSymptoms ? "py-6" : "py-10",
      )}
    >
      <Companion
        pose="waving"
        className={hasSymptoms ? "size-32" : "size-50"}
      />
      <div className="flex flex-col gap-1">
        <h2 id="no-periods" className="text-2xl font-black">
          No periods yet
        </h2>
        <p className="font-semibold text-muted-foreground">
          Record your first from Today or Calendar.
        </p>
      </div>
    </section>
  );
}

const cycleHeading = (
  <h2 id="cycle-length" className="text-md font-black text-accent-foreground">
    Cycle length
  </h2>
);

function CycleAverage({ cycles }: { readonly cycles: Cycles }) {
  const shown = cycles.values.slice(-chartedCycles);
  const lengths = shown.map(({ days }) => days);
  const shortest = Math.min(...lengths);
  const span = Math.max(7, Math.max(...lengths) - shortest);
  return (
    <>
      <div className="flex flex-col gap-1">
        {cycleHeading}
        <p className="flex items-baseline gap-2">
          <span className="text-7xl font-black">{cycles.average}</span>
          <span className="text-2xl font-black">days on average</span>
        </p>
        <p className="text-sm font-bold text-muted-foreground">
          Average of {cycles.count} recorded cycles, {rangeText(cycles)}
        </p>
      </div>
      <ol
        aria-label="Recorded cycle lengths in days"
        className="flex min-h-46.5 gap-2.5 rounded-xl bg-card/70 p-2.5"
      >
        {shown.map(({ from, days }, index) => (
          <li
            key={from}
            className="flex flex-1 flex-col items-center justify-end gap-1.5"
          >
            <span className="text-sm font-black">{days}</span>
            <span
              aria-hidden="true"
              className={cn(
                "w-full max-w-10 rounded-sm",
                index === shown.length - 1 ? "bg-primary" : "bg-primary/35",
              )}
              style={{
                height: `calc(var(--spacing) * ${String(12 + Math.floor((15 * (days - shortest)) / span))})`,
              }}
            />
            <span className="text-2xs font-extrabold text-muted-foreground">
              {formatCalendarDate(from, { month: "short" })}
            </span>
          </li>
        ))}
      </ol>
      {cycles.count > chartedCycles && (
        <p className="text-sm font-bold text-muted-foreground">
          The chart shows the latest {chartedCycles}
        </p>
      )}
    </>
  );
}

function CycleList({
  cycles,
  today,
}: {
  readonly cycles: Cycles;
  readonly today: CalendarDate;
}) {
  return (
    <>
      {cycleHeading}
      {cycles.count > 0 && (
        <ul>
          {cycles.values.map(({ from, to, days }) => (
            <li
              key={from}
              className="flex items-baseline justify-between gap-3 border-primary/15 py-3 not-first:border-t"
            >
              <span className="text-2xl font-black">{daysText(days)}</span>
              <span className="text-sm font-bold text-muted-foreground">
                {spanText(from, to, today)}
              </span>
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-center gap-3 rounded-lg bg-card/70 px-3.5 py-3">
        <span aria-hidden="true" className="flex gap-1">
          {[0, 1, 2].map((step) => (
            <span
              key={step}
              className={cn(
                "h-2 w-7 rounded-full",
                step < cycles.count
                  ? "bg-primary"
                  : "bg-card inset-ring-[1.5px] inset-ring-primary/60",
              )}
            />
          ))}
        </span>
        <p className="text-sm font-extrabold">
          An average appears after 3 cycles.
        </p>
      </div>
    </>
  );
}

function Tile({
  id,
  name,
  value,
  note,
  icon,
  iconClassName,
}: {
  readonly id: string;
  readonly name: string;
  readonly value: string;
  readonly note: string;
  readonly icon: ReactNode;
  readonly iconClassName: string;
}) {
  return (
    <section
      aria-labelledby={id}
      className="flex min-w-0 flex-1 flex-col gap-2.5 rounded-2xl bg-card p-4 shadow-card"
    >
      <span
        aria-hidden="true"
        className={cn(
          "flex size-9 items-center justify-center rounded-sm [&_svg]:size-5",
          iconClassName,
        )}
      >
        {icon}
      </span>
      <h2 id={id} className="text-sm font-extrabold text-muted-foreground">
        {name}
      </h2>
      <p className="flex flex-col gap-0.5">
        <span className="text-4xl leading-[1.05] font-black">{value}</span>
        <span className="text-xs font-bold text-muted-foreground">{note}</span>
      </p>
    </section>
  );
}

function NotCounted({
  cycles,
  durations,
  today,
}: {
  readonly cycles: Cycles;
  readonly durations: Durations;
  readonly today: CalendarDate;
}) {
  const excluded = [
    ...cycles.excluded.flatMap(({ from, to }) => {
      const at = from ?? to;
      return at === undefined
        ? []
        : [
            {
              at,
              dates: intervalText(from, to, today),
              reason: "Spans an incomplete history gap",
            },
          ];
    }),
    ...durations.excluded.map((period) => ({
      at: period.start,
      ...(period.reason === "unknown-end"
        ? {
            dates: `Period from ${dateText(period.start, today)}`,
            reason: "Last day not recorded",
          }
        : {
            dates: periodText(period, today),
            reason: `Last day is ${monthDay(period.end)}`,
          }),
    })),
  ].sort((left, right) => compareCalendarDates(right.at, left.at));
  if (excluded.length === 0) return null;
  return (
    <section
      aria-labelledby="not-counted"
      className="-mx-1 flex flex-col gap-2.5 self-stretch"
    >
      <h2 id="not-counted" className="mx-1 text-xl font-black">
        Not counted
      </h2>
      <ul
        aria-labelledby="not-counted"
        className="rounded-xl bg-card shadow-card"
      >
        {excluded.map(({ dates, reason }) => (
          <li
            key={dates}
            className="flex min-h-15.5 items-center gap-3 border-border px-3.5 py-2.5 not-first:border-t"
          >
            <span
              aria-hidden="true"
              className={cn("h-5 w-7.5 shrink-0 rounded-full", gapOutline)}
            />
            <span className="flex flex-col gap-0.5">
              <span className="font-extrabold">{dates}</span>
              <span className="text-sm font-bold text-muted-foreground">
                {reason}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

const rangeText = ({ range }: Pick<Cycles, "range">) =>
  range && `from ${String(range.shortest)} to ${String(range.longest)} days`;

function durationText(durations: Durations) {
  const { average, count, values } = durations;
  if (average !== undefined)
    return {
      value: daysText(average),
      note: `Average of ${String(count)}, ${String(rangeText(durations))}`,
    };
  const [first, second] = values.map(({ days }) => days);
  return {
    value:
      second === undefined
        ? daysText(first ?? 0)
        : `${String(first)} and ${daysText(second)}`,
    note: `${String(count)} ${count === 1 ? "period" : "periods"}`,
  };
}

const spanText = (from: CalendarDate, to: CalendarDate, today: CalendarDate) =>
  `${dateText(from, today)} to ${dateText(addDays(to, -1), today)}`;

const periodText = (
  { start, end }: { readonly start: CalendarDate; readonly end: CalendarDate },
  today: CalendarDate,
) =>
  start === end
    ? `Period on ${dateText(start, today)}`
    : `Period from ${dateText(start, today)} to ${dateText(end, today)}`;

function intervalText(
  from: CalendarDate | undefined,
  to: CalendarDate | undefined,
  today: CalendarDate,
) {
  if (from && to) return spanText(from, to, today);
  if (from) return `After ${dateText(from, today)}`;
  return to ? `Before ${dateText(to, today)}` : "";
}
