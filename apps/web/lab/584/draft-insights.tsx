import type { Symptom } from "@bloom/domain";
import { webRoutes } from "@bloom/contracts/web-routes";
import { cn } from "cn";
import type { ReactNode } from "react";
import { Companion } from "#ui/companion";
import {
  BloatingIcon,
  BreastTendernessIcon,
  CalendarIcon,
  CrampsIcon,
  HeadacheIcon,
  MediumFlowIcon,
} from "#ui/icons";
import { accountWith } from "../fixtures.ts";
import { ShellFrame } from "../shell-frame.tsx";
import {
  daysOf,
  monthOf,
  type RecordedPeriod,
  summaryOf,
  today,
} from "./history.ts";

const account = accountWith({ today });

export const symptomIcons: Record<Symptom, ReactNode> = {
  "cramps-pain": <CrampsIcon />,
  headache: <HeadacheIcon />,
  bloating: <BloatingIcon />,
  "breast-tenderness": <BreastTendernessIcon />,
};

export function DraftInsights({
  history,
  isBelowSummaries = false,
  children,
}: {
  readonly history: readonly RecordedPeriod[];
  readonly isBelowSummaries?: boolean;
  readonly children: ReactNode;
}) {
  return (
    <ShellFrame account={account} path={webRoutes.insights}>
      {!isBelowSummaries && (
        <>
          <div className="flex min-h-14 items-center">
            <h1 className="narrow:text-4xl">Insights</h1>
          </div>
          {history.length > 0 && <Summaries history={history} />}
        </>
      )}
      {children}
    </ShellFrame>
  );
}

function Summaries({
  history,
}: {
  readonly history: readonly RecordedPeriod[];
}) {
  const summary = summaryOf(history);
  const tiles = [
    {
      name: "Period length",
      value: daysOf(summary.length),
      note: summary.lengthNote,
      icon: <MediumFlowIcon />,
      color: "bg-butter text-butter-foreground",
    },
    {
      name: "Periods logged",
      value: String(summary.count),
      note: summary.since,
      icon: <CalendarIcon />,
      color: "bg-mint text-mint-foreground",
    },
  ];
  return (
    <>
      <section
        aria-labelledby="cycle-length"
        className="-mx-1 flex flex-col gap-4 self-stretch rounded-3xl bg-blush p-5"
      >
        <div className="flex flex-col gap-1">
          <h2
            id="cycle-length"
            className="text-md font-black text-accent-foreground"
          >
            Cycle length
          </h2>
          <p className="flex items-baseline gap-2">
            <span className="text-7xl font-black">{summary.average}</span>
            <span className="text-2xl font-black">days on average</span>
          </p>
          <p className="text-sm font-bold text-muted-foreground">
            {summary.cycleNote}
          </p>
        </div>
        <ol
          aria-label="Recorded cycle lengths in days"
          className="flex min-h-46.5 gap-2.5 rounded-xl bg-card/70 p-2.5"
        >
          {summary.cycles.map(({ start, days }, index) => (
            <li
              key={start}
              className="flex flex-1 flex-col items-center justify-end gap-1.5"
            >
              <span className="text-sm font-black">{days}</span>
              <span
                aria-hidden="true"
                className={cn(
                  "w-full max-w-10 rounded-sm",
                  index === summary.cycles.length - 1
                    ? "bg-primary"
                    : "bg-primary/35",
                )}
                style={{ height: `${String((days - 19.5) * 8)}px` }}
              />
              <span className="text-2xs font-extrabold text-muted-foreground">
                {monthOf(start).slice(0, 3)}
              </span>
            </li>
          ))}
        </ol>
        {summary.hasMoreCycles && (
          <p className="text-sm font-bold text-muted-foreground">
            The chart shows the latest 6
          </p>
        )}
      </section>
      <div className="-mx-1 flex gap-3 self-stretch">
        {tiles.map(({ name, value, note, icon, color }) => (
          <section
            key={name}
            className="flex min-w-0 flex-1 flex-col gap-2.5 rounded-2xl bg-card p-4 shadow-card"
          >
            <span
              aria-hidden="true"
              className={cn(
                "flex size-9 items-center justify-center rounded-sm [&_svg]:size-5",
                color,
              )}
            >
              {icon}
            </span>
            <h2 className="text-sm font-extrabold text-muted-foreground">
              {name}
            </h2>
            <p className="flex flex-col gap-0.5">
              <span className="text-4xl leading-[1.05] font-black">
                {value}
              </span>
              <span className="text-xs font-bold text-muted-foreground">
                {note}
              </span>
            </p>
          </section>
        ))}
      </div>
      {summary.notCounted.length > 0 && (
        <Section id="not-counted" title="Not counted">
          <ul className="rounded-xl bg-card shadow-card">
            {summary.notCounted.map(({ dates, reason }) => (
              <li
                key={dates}
                className="flex min-h-15.5 items-center gap-3 border-border px-3.5 py-2.5 not-first:border-t"
              >
                <GapMark className="w-7.5" />
                <span className="flex flex-col gap-0.5">
                  <span className="font-extrabold">{dates}</span>
                  <span className="text-sm font-bold text-muted-foreground">
                    {reason}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </>
  );
}

export function GapMark({ className }: { readonly className: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "h-5 shrink-0 rounded-full border-2 border-dotted border-muted-foreground",
        className,
      )}
    />
  );
}

export function Section({
  id,
  title,
  aside,
  children,
}: {
  readonly id: string;
  readonly title: string;
  readonly aside?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className="-mx-1 flex flex-col gap-2.5 self-stretch"
    >
      <div className="mx-1 flex items-center justify-between gap-3">
        <h2 id={id} className="text-xl font-black">
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function SymptomIcon({ symptom }: { readonly symptom: Symptom }) {
  return (
    <span
      aria-hidden="true"
      className="flex size-9 shrink-0 items-center justify-center rounded-sm bg-butter text-butter-foreground [&_svg]:size-6"
    >
      {symptomIcons[symptom]}
    </span>
  );
}

export function NoSymptoms() {
  return (
    <Section id="symptoms" title="Symptoms">
      <div className="flex flex-col gap-1 rounded-xl bg-card p-4 shadow-card">
        <p className="font-extrabold">No symptoms recorded</p>
        <p className="text-sm font-bold text-muted-foreground">
          When you log a symptom, its dates appear here.
        </p>
      </div>
    </Section>
  );
}

export function NoPeriods({ hasSymptoms }: { readonly hasSymptoms: boolean }) {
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
      <h2 id="no-periods" className="text-2xl font-black">
        No periods recorded
      </h2>
      <p className="font-semibold text-muted-foreground">
        {hasSymptoms
          ? "Record a period on Today or in Calendar to see your period history and cycle lengths here."
          : "Record a period on Today or in Calendar to see your period history and cycle lengths here. Symptoms you log appear here too."}
      </p>
    </section>
  );
}
