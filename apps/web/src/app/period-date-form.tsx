import { compareCalendarDates } from "@bloom/domain";
import type { CalendarDate } from "@bloom/domain";
import { useRef, useState } from "react";
import { Button } from "#ui/button";
import type { AccountSession, CommandResult, PeriodHistory } from "../local";
import { dateRange, monthDay, useToday } from "./dates.ts";
import { Month } from "./month.tsx";

export type RecordedPeriod = PeriodHistory["periods"][number];

type Refusal = Exclude<CommandResult<unknown>, { kind: "committed" }>;

interface Problem {
  readonly title: string;
  readonly detail: string;
  readonly canRetry?: boolean;
}

function problemWith(
  refusal: Refusal,
  day: CalendarDate,
  ending?: RecordedPeriod,
): Problem {
  switch (refusal.kind) {
    case "invalid":
      if (ending && day < ending.start)
        return {
          title: `${monthDay(day)} is before your period started`,
          detail: `Nothing was saved. Choose ${monthDay(ending.start)} or later.`,
        };
      return {
        title: `${monthDay(day)} is in the future`,
        detail: "Nothing was saved. Choose today or an earlier day.",
      };
    case "conflict": {
      if (refusal.reason === "stale-revision")
        return {
          title: "Your period changed in another tab",
          detail: "Nothing was saved. Cancel to see its dates.",
        };
      const [period] = refusal.periods.toSorted((a, b) =>
        compareCalendarDates(a.start, b.start),
      );
      if (period === undefined) break;
      const { start, end = start } = period;
      return {
        title:
          ending || end === start
            ? `This overlaps your period that started ${monthDay(start)}`
            : `${monthDay(day)} is in your period from ${dateRange(start, end)}`,
        detail: ending
          ? `Nothing was saved. Choose a day before ${monthDay(start)}.`
          : "Nothing was saved. Choose another day.",
      };
    }
    case "resolution-required":
    case "fenced":
    case "storage-failed":
      break;
  }
  return {
    title: "Not saved",
    detail: `${monthDay(day)} is still chosen. Try again.`,
    canRetry: true,
  };
}

export function PeriodDateForm({
  account,
  periods,
  ending,
  onSaved,
  onCancel,
}: {
  readonly account: AccountSession;
  readonly periods: PeriodHistory["periods"];
  readonly ending?: RecordedPeriod | undefined;
  readonly onSaved: () => void;
  readonly onCancel: () => void;
}) {
  const today = useToday(account);
  const [day, setDay] = useState(today);
  const [problem, setProblem] = useState<Problem>();
  const [attempt, setAttempt] = useState(0);
  const isSaving = useRef(false);

  const save = async () => {
    if (isSaving.current) return;
    isSaving.current = true;
    const result = await (ending
      ? account.setPeriodEnd({
          id: ending.id,
          expectedRevision: ending.revision,
          end: day,
        })
      : account.recordPeriodStart({ start: day }));
    isSaving.current = false;
    if (result.kind === "committed") {
      onSaved();
    } else {
      setProblem(problemWith(result, day, ending));
      setAttempt(attempt + 1);
    }
  };

  return (
    <>
      <Month
        today={today}
        periods={periods}
        chosen={day}
        joinedFrom={problem && !problem.canRetry ? undefined : ending?.start}
        isRefused={problem !== undefined}
        onChoose={(date) => {
          setDay(date);
          setProblem(undefined);
        }}
      />
      {problem && (
        <div
          key={attempt}
          role="alert"
          className="flex gap-3 rounded-xl border-2 border-destructive bg-card-muted px-3.5 py-3"
        >
          <span
            aria-hidden="true"
            className="flex size-6 shrink-0 items-center justify-center rounded-full bg-destructive font-black text-destructive-foreground"
          >
            !
          </span>
          <div className="flex flex-col gap-0.75">
            <p className="leading-[1.3] font-black">{problem.title}</p>
            <p className="text-sm leading-[1.4] text-muted-foreground">
              {problem.detail}
            </p>
          </div>
        </div>
      )}
      <div className="flex flex-col gap-2">
        <Button
          onClick={() => {
            void save();
          }}
        >
          {problem?.canRetry
            ? "Retry"
            : ending
              ? "Save last day"
              : "Save period"}
        </Button>
        <Button variant="ghost" className="min-h-12" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </>
  );
}
