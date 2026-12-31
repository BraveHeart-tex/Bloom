import type { CalendarDate } from "@bloom/domain";
import { monthDay } from "../../src/app/dates.ts";
import { Month } from "../../src/app/month.tsx";
import {
  Actions,
  OnToday,
  Sheet,
  TextAction,
  tooFarProblem,
} from "./draft-sheet.tsx";
import { today, tooFar } from "./story.ts";

const doNothing = () => undefined;

export function FirstDayQuestion({ end }: { readonly end?: CalendarDate }) {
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
        <Actions name="Save period">
          <div className="flex min-h-15.5 items-center gap-2 rounded-xl bg-card-muted px-3.5 py-2">
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <p className="font-black">
                {end ? `Last day ${monthDay(end)}` : "Last day not recorded"}
              </p>
              <p className="text-sm leading-[1.4] text-muted-foreground">
                {end
                  ? "From your usual period length"
                  : "Add it if you know it"}
              </p>
            </div>
            <TextAction className="-mr-2">{end ? "Change" : "Add"}</TextAction>
          </div>
        </Actions>
      </Sheet>
    </OnToday>
  );
}

export function LastDayRefused() {
  return (
    <OnToday>
      <Sheet
        title="When is the last day?"
        line={`The first day is ${monthDay(today)}.`}
      >
        <Month
          today={today}
          periods={[]}
          chosen={tooFar}
          isRefused
          onChoose={doNothing}
        />
        <Actions name="Save period" problem={tooFarProblem} />
      </Sheet>
    </OnToday>
  );
}
