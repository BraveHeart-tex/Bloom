import type { CalendarDate } from "@bloom/domain";
import { cn } from "cn";
import { Button } from "#ui/button";
import { PlusIcon } from "#ui/icons";
import { monthDay } from "../../src/app/dates.ts";
import { Month } from "../../src/app/month.tsx";
import { RefusedBadge } from "../../src/app/period-saving.tsx";
import {
  Actions,
  Hint,
  OnToday,
  type Problem,
  Sheet,
  TextAction,
} from "./draft-sheet.tsx";
import { today } from "./story.ts";

const doNothing = () => undefined;

export function MinusIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
    >
      <path d="M5 12h14" />
    </svg>
  );
}

export function Step({
  name,
  isMore = false,
  isDisabled = false,
}: {
  readonly name: string;
  readonly isMore?: boolean;
  readonly isDisabled?: boolean;
}) {
  return (
    <Button
      variant="secondary"
      size="icon"
      aria-label={name}
      disabled={isDisabled}
    >
      {isMore ? <PlusIcon /> : <MinusIcon />}
    </Button>
  );
}

export function SteppedLastDay({
  end,
  problem,
}: {
  readonly end?: CalendarDate;
  readonly problem?: Problem;
}) {
  const isRefused = problem !== undefined;
  return (
    <OnToday>
      <Sheet title="When was the first day?">
        <Month
          today={today}
          periods={[]}
          chosen={today}
          joined={end && { start: today, end }}
          isRefused={false}
          onChoose={doNothing}
        />
        <div
          role="group"
          aria-label="Last day"
          className={cn(
            "flex h-15.5 items-center gap-2 rounded-xl border-3 bg-card-muted px-2",
            isRefused ? "border-destructive" : "border-card-muted",
          )}
        >
          <Step name="One day earlier" isDisabled={!end} />
          <p className="flex min-w-0 flex-1 flex-col gap-0.5 text-center">
            <span className="text-xs font-extrabold text-muted-foreground">
              Last day
            </span>
            <span className="flex items-center justify-center gap-1.5 font-black">
              {end ? monthDay(end) : "Not recorded"}
              {isRefused && <RefusedBadge className="size-4.5 text-xs" />}
            </span>
          </p>
          <Step name="One day later" isMore />
        </div>
        <Actions name="Save period" problem={problem}>
          <div className="flex min-h-11 items-center gap-2">
            {end ? (
              <>
                <Hint>Filled in from your usual period length.</Hint>
                <TextAction className="-mr-3.5">Remove last day</TextAction>
              </>
            ) : (
              <Hint>Leave the last day empty if you don’t know it.</Hint>
            )}
          </div>
        </Actions>
      </Sheet>
    </OnToday>
  );
}
