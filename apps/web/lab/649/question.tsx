import { addDays, type CalendarDate } from "@bloom/domain";
import { type ReactNode, useState } from "react";
import type { AccountSession } from "../../src/local";
import { monthDay, useToday } from "../../src/app/dates.ts";
import { Month } from "../../src/app/month.tsx";
import { NumberWheel } from "../../src/app/number-wheel.tsx";
import { RefusedBadge } from "../../src/app/period-saving.tsx";
import { BuiltToday } from "../602/built-tab.tsx";

export type Step = "start" | "period" | "cycle";

export interface Scene {
  readonly account: AccountSession;
  readonly step: Step;
  readonly start?: CalendarDate;
  readonly opensOn?: CalendarDate;
  readonly hasFailed?: boolean;
}

const wheels = {
  period: { name: "Usual period length", min: 1, max: 14, startsOn: 4 },
  cycle: { name: "Cycle length", min: 15, max: 90, startsOn: 28 },
};

const titles = {
  start: "When did your last period start?",
  period: "How long does your period usually last?",
  cycle: "How long is your cycle?",
};

const descriptions = {
  start: "Choose its first day.",
  period: "From the first day to the last, both included.",
  cycle: "From the start of one period to the next.",
};

const unsure = {
  start: "Not sure? Skip it. You can add it later in Calendar.",
  period: "Not sure? Skip it. You can set it later in Settings.",
  cycle: "Not sure? Skip it. You can set it later in Settings.",
};

const stillNotSet = {
  start: "Your period is still not recorded. Try again.",
  period: "Your usual period length is still not set. Try again.",
  cycle: "Your cycle length is still not set. Try again.",
};

const unit = (days: number) => (days === 1 ? "day" : "days");

export function useQuestion({
  account,
  step,
  start,
  opensOn,
  hasFailed,
}: Scene) {
  const today = useToday(account);
  const [day, setDay] = useState(opensOn);
  const [days, setDays] = useState(
    step === "cycle" ? wheels.cycle.startsOn : wheels.period.startsOn,
  );
  const [isRefused, setIsRefused] = useState(hasFailed === true);
  const end = step === "period" && start ? addDays(start, days - 1) : undefined;
  const lastDay = end && end >= today ? end : undefined;
  const answer =
    step === "start" ? day && monthDay(day) : `${String(days)} ${unit(days)}`;

  return {
    title: titles[step],
    description: descriptions[step],
    control:
      step === "start" ? (
        <Month
          today={today}
          periods={[]}
          chosen={day}
          isRefused={isRefused}
          onChoose={(chosen) => {
            setDay(chosen);
            setIsRefused(false);
          }}
        />
      ) : (
        <NumberWheel
          {...wheels[step]}
          unit={unit}
          value={days}
          onChange={(chosen) => {
            setDays(chosen);
            setIsRefused(false);
          }}
          isRefused={isRefused}
        />
      ),
    lastDay: lastDay && monthDay(lastDay),
    unsure: unsure[step],
    problem: isRefused
      ? lastDay
        ? "Your usual period length and last day are still not set. Try again."
        : stillNotSet[step]
      : undefined,
    saveName: isRefused ? "Retry" : answer ? `Save ${answer}` : "Save",
    canSave: answer !== undefined,
    save: () => {
      setIsRefused(true);
    },
  };
}

export type Question = ReturnType<typeof useQuestion>;

export function LastDay({ children }: { readonly children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-card-muted px-4 py-3">
      <span className="flex flex-col gap-0.5">
        <span className="font-black">Last day</span>
        <span className="text-sm text-muted-foreground">
          Saving adds it to your period
        </span>
      </span>
      <span className="text-lg font-black">{children}</span>
    </div>
  );
}

export function Below({ question }: { readonly question: Question }) {
  return (
    <>
      {question.lastDay && <LastDay>{question.lastDay}</LastDay>}
      {question.problem ? (
        <div
          role="alert"
          className="flex gap-3 rounded-xl border-2 border-destructive bg-card-muted px-3.5 py-3"
        >
          <RefusedBadge className="size-6 text-base" />
          <div className="flex flex-col gap-0.75">
            <p className="leading-[1.3] font-black">Not saved</p>
            <p className="text-sm leading-[1.4] text-muted-foreground">
              {question.problem}
            </p>
          </div>
        </div>
      ) : (
        <p className="text-center text-sm leading-[1.4] text-muted-foreground">
          {question.unsure}
        </p>
      )}
    </>
  );
}

export function OverToday({
  account,
  children,
}: {
  readonly account: AccountSession;
  readonly children: ReactNode;
}) {
  return (
    <>
      <BuiltToday account={account} />
      {children}
    </>
  );
}

export const stepNumber = { start: 1, period: 2, cycle: 3 };
