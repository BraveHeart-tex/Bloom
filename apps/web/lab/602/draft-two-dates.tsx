import type { CalendarDate } from "@bloom/domain";
import { cn } from "cn";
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

function DateTile({
  name,
  date,
  isChosen,
  isRefused,
}: {
  readonly name: string;
  readonly date: CalendarDate | undefined;
  readonly isChosen: boolean;
  readonly isRefused: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={isChosen}
      className={cn(
        "flex h-15.5 min-w-0 flex-1 items-center gap-2 rounded-xl border-3 px-3.25 text-left",
        isChosen
          ? isRefused
            ? "border-destructive bg-card"
            : "border-ring bg-card"
          : "border-card-muted bg-card-muted",
      )}
    >
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-xs font-extrabold text-muted-foreground">
          {name}
        </span>
        <span className="font-black whitespace-nowrap">
          {date ? monthDay(date) : "Not recorded"}
        </span>
      </span>
      {isChosen && isRefused && <RefusedBadge className="size-4.5 text-xs" />}
    </button>
  );
}

export function TwoDates({
  end,
  isChoosingEnd = false,
  problem,
}: {
  readonly end?: CalendarDate;
  readonly isChoosingEnd?: boolean;
  readonly problem?: Problem;
}) {
  const isRefused = problem !== undefined;
  return (
    <OnToday>
      <Sheet title="Record period">
        <div role="group" aria-label="Period dates" className="flex gap-2.5">
          <DateTile
            name="First day"
            date={today}
            isChosen={!isChoosingEnd}
            isRefused={isRefused}
          />
          <DateTile
            name="Last day"
            date={end}
            isChosen={isChoosingEnd}
            isRefused={isRefused}
          />
        </div>
        <Month
          today={today}
          periods={[]}
          chosen={isChoosingEnd ? end : today}
          joined={end && !isRefused ? { start: today, end } : undefined}
          isRefused={isRefused}
          onChoose={doNothing}
        />
        <Actions name="Save period" problem={problem}>
          <div className="flex min-h-11 items-center gap-2">
            {end ? (
              <>
                <Hint>Last day filled in from your usual period length.</Hint>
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
