import { compareCalendarDates, latestPeriodEnd } from "@bloom/domain";
import type { CalendarDate, Period } from "@bloom/domain";
import { cn } from "cn";
import { type ReactNode, type RefObject, useState } from "react";
import { Button } from "#ui/button";
import type { CommandResult } from "../local";
import { dateRange, monthDay } from "./dates.ts";

type Refusal = Exclude<CommandResult<unknown>, { kind: "committed" }>;
type Overlap = Extract<Refusal, { reason: "overlap" }>;
export type Split = Extract<Refusal, { kind: "resolution-required" }>;

export type DateField = "start" | "end";

interface Problem {
  readonly title: string;
  readonly detail: string;
  readonly field?: DateField;
  readonly canRetry?: boolean;
}

const changedElsewhere = "Your period changed in another tab";
export const encounterChangedElsewhere =
  "This encounter changed in another tab";

export function problemWith(
  refusal: Refusal,
  { start, end = start }: Period,
  chosen: string,
  today: CalendarDate,
  firstDay = "your period started",
): Problem {
  switch (refusal.kind) {
    case "invalid": {
      const [reason] = refusal.reasons;
      const field = reason?.field === "start" ? "start" : "end";
      if (reason?.code === "end-before-start")
        return {
          field,
          title: `${monthDay(end)} is before ${firstDay}`,
          detail: `Nothing was saved. Choose ${monthDay(start)} or later.`,
        };
      if (reason?.code === "too-far-ahead")
        return {
          field,
          title: `${monthDay(end)} is too far ahead`,
          detail: `Nothing was saved. Choose ${monthDay(latestPeriodEnd(today))} or earlier.`,
        };
      return {
        field,
        title: `${monthDay(field === "start" ? start : end)} is in the future`,
        detail: "Nothing was saved. Choose today or an earlier day.",
      };
    }
    case "conflict": {
      if (refusal.reason === "stale-revision")
        return {
          title: changedElsewhere,
          detail: "Nothing was saved. Cancel to see its dates.",
        };
      if (refusal.reason === "section-disabled") break;
      const [period] = refusal.periods.toSorted((a, b) =>
        compareCalendarDates(a.start, b.start),
      );
      if (period === undefined) break;
      const { start: from, end: to = from } = period;
      const isLater = start < from;
      return {
        field: isLater ? "end" : "start",
        title:
          isLater || from === to
            ? `This overlaps your period that started ${monthDay(from)}`
            : `${monthDay(start)} is in your period from ${dateRange(from, to)}`,
        detail: isLater
          ? `Nothing was saved. Choose a day before ${monthDay(from)}.`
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
    detail: `${chosen} still chosen. Try again.`,
    canRetry: true,
  };
}

export function deleteProblem(refusal: Refusal, dates: string): Problem {
  return refusal.kind === "conflict"
    ? {
        title: changedElsewhere,
        detail: "Nothing was deleted. Cancel to see its dates.",
      }
    : {
        title: "Not deleted",
        detail: `${dates} is still recorded. Try again.`,
        canRetry: true,
      };
}

export function deleteEncounterProblem(refusal: Refusal): Problem | undefined {
  // CONSTRAINT: signing out or turning the section off in another tab closes the question, with no alert over intimate answers.
  if (refusal.kind === "fenced") return undefined;
  if (refusal.kind !== "conflict")
    return {
      title: "Not deleted",
      detail: "This encounter is still recorded. Try again.",
      canRetry: true,
    };
  return refusal.reason === "section-disabled"
    ? undefined
    : {
        title: encounterChangedElsewhere,
        detail: "Nothing was deleted. Cancel to see the change.",
      };
}

const historyChangedElsewhere = "Your history changed in another tab";

export function markProblem({ kind }: Refusal): Problem {
  return kind === "invalid" || kind === "conflict"
    ? {
        title: historyChangedElsewhere,
        detail: "Nothing was saved. Cancel to see the change.",
      }
    : {
        title: "Not saved",
        detail: "This time isn’t marked yet. Try again.",
        canRetry: true,
      };
}

export function lastDayProblem({ kind }: Refusal): Problem {
  return kind === "invalid" || kind === "conflict"
    ? {
        title: historyChangedElsewhere,
        detail: "Nothing was saved. Save again to set only the length.",
      }
    : {
        title: "Not saved",
        detail:
          "Your usual period length and last day are still not set. Try again.",
        canRetry: true,
      };
}

export function removeMarkProblem({ kind }: Refusal): Problem {
  return kind === "conflict"
    ? {
        title: historyChangedElsewhere,
        detail: "Nothing was removed. Cancel to see the change.",
      }
    : {
        title: "Not removed",
        detail: "This time is still marked. Try again.",
        canRetry: true,
      };
}

export function usePeriodSave({
  isSavingRef,
  command,
  explain,
  onSaved,
  onRefused,
  onOverlap,
  onSplit,
}: {
  readonly isSavingRef: RefObject<boolean>;
  readonly command: () => Promise<CommandResult<unknown>>;
  readonly explain: (refusal: Refusal) => Problem | undefined;
  readonly onSaved: () => void;
  readonly onRefused?: (problem: Problem) => void;
  readonly onOverlap?: ((periods: Overlap["periods"]) => void) | undefined;
  readonly onSplit?: (split: Split) => void;
}) {
  const [problem, setProblem] = useState<Problem>();
  const [attempt, setAttempt] = useState(0);
  return {
    problem,
    attempt,
    clearProblem: () => {
      setProblem(undefined);
    },
    save: async () => {
      if (isSavingRef.current) return;
      isSavingRef.current = true;
      const result = await command().finally(() => {
        isSavingRef.current = false;
      });
      if (result.kind === "committed") {
        onSaved();
      } else if (
        onOverlap &&
        result.kind === "conflict" &&
        result.reason === "overlap"
      ) {
        onOverlap(result.periods);
      } else if (onSplit && result.kind === "resolution-required") {
        onSplit(result);
      } else {
        const refused = explain(result);
        setProblem(refused);
        setAttempt(attempt + 1);
        if (refused) onRefused?.(refused);
      }
    },
  };
}

export function SaveActions({
  name,
  saving: { problem, attempt, save },
  onCancel,
  cancelName = "Cancel",
  isDisabled,
  variant,
  children,
}: {
  readonly name: string;
  readonly saving: ReturnType<typeof usePeriodSave>;
  readonly onCancel: () => void;
  readonly cancelName?: string;
  readonly isDisabled?: boolean;
  readonly variant?: "destructive";
  readonly children?: ReactNode;
}) {
  return (
    <>
      {problem ? (
        <div
          key={attempt}
          role="alert"
          className="flex gap-3 rounded-xl border-2 border-destructive bg-card-muted px-3.5 py-3"
        >
          <RefusedBadge className="size-6 text-base" />
          <div className="flex flex-col gap-0.75">
            <p className="leading-[1.3] font-black">{problem.title}</p>
            <p className="text-sm leading-[1.4] text-muted-foreground">
              {problem.detail}
            </p>
          </div>
        </div>
      ) : (
        children
      )}
      <div className="flex flex-col gap-2">
        <Button
          variant={variant}
          disabled={isDisabled}
          onClick={() => {
            void save();
          }}
        >
          {problem?.canRetry ? "Retry" : name}
        </Button>
        <Button variant="ghost" className="min-h-12" onClick={onCancel}>
          {cancelName}
        </Button>
      </div>
    </>
  );
}

export function RefusedBadge({ className }: { readonly className: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full bg-destructive font-black text-destructive-foreground",
        className,
      )}
    >
      !
    </span>
  );
}

export function SavingStatus() {
  return (
    <span className="flex h-5 items-center gap-1.5 text-muted-foreground">
      <span
        aria-hidden="true"
        className="flex gap-0.75 *:size-1.25 *:rounded-full *:bg-current"
      >
        <span />
        <span className="opacity-60" />
        <span className="opacity-30" />
      </span>
      <span>Saving…</span>
    </span>
  );
}
