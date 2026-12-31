import type { CalendarDate } from "@bloom/domain";
import { Month } from "../../src/app/month.tsx";
import { DateTile } from "./date-tile.tsx";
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
