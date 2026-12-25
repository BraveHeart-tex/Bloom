import type { CalendarDate } from "@bloom/domain";
import { useRef, useState } from "react";
import { Button } from "#ui/button";
import type { AccountSession, CommandResult, PeriodHistory } from "../local";
import { dateRange, monthDay, useToday } from "./dates.ts";
import { Month } from "./month.tsx";

type Refusal = Exclude<CommandResult<unknown>, { kind: "committed" }>;

interface Problem {
  readonly title: string;
  readonly detail: string;
  readonly canRetry?: boolean;
}

function problemWith(refusal: Refusal, day: CalendarDate): Problem {
  switch (refusal.kind) {
    case "invalid":
      return {
        title: `${monthDay(day)} is in the future`,
        detail: "Nothing was saved. Choose today or an earlier day.",
      };
    case "conflict": {
      const period =
        refusal.reason === "overlap" ? refusal.periods[0] : undefined;
      if (period === undefined) break;
      const { start, end = start } = period;
      return {
        title:
          end === start
            ? `This overlaps your period that started ${monthDay(start)}`
            : `${monthDay(day)} is in your period from ${dateRange(start, end)}`,
        detail: "Nothing was saved. Choose another day.",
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

export function RecordPeriod({
  account,
  periods,
  onSaved,
  onCancel,
}: {
  readonly account: AccountSession;
  readonly periods: PeriodHistory["periods"];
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
    const result = await account.recordPeriodStart({ start: day });
    isSaving.current = false;
    if (result.kind === "committed") {
      onSaved();
    } else {
      setProblem(problemWith(result, day));
      setAttempt(attempt + 1);
    }
  };

  return (
    <>
      <Month
        today={today}
        periods={periods}
        chosen={day}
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
          {problem?.canRetry ? "Retry" : "Save period"}
        </Button>
        <Button variant="ghost" className="min-h-12" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </>
  );
}
