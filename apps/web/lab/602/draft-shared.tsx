import { Button } from "#ui/button";
import { Drawer, DrawerContent, DrawerTitle } from "#ui/drawer";
import { Calendar } from "../../src/app/calendar.tsx";
import { dateRange, monthDay } from "../../src/app/dates.ts";
import { useHistory } from "../../src/app/history.ts";
import { Month } from "../../src/app/month.tsx";
import { webRoutes } from "@bloom/contracts/web-routes";
import { ShellFrame } from "../shell-frame.tsx";
import { Actions, Sheet, TextAction } from "./draft-sheet.tsx";
import { TodayDates } from "./draft-today.tsx";
import { lastDay, midPeriod, midPeriodAccount, today } from "./story.ts";

const doNothing = () => undefined;

export function CalendarSolid() {
  const history = useHistory(midPeriodAccount);
  return (
    <ShellFrame account={midPeriodAccount} path={webRoutes.calendar}>
      <Calendar account={midPeriodAccount} history={history} />
    </ShellFrame>
  );
}

export function ChangeLastDay() {
  return (
    <>
      <TodayDates />
      <Sheet
        title="Change last day"
        line={`Your period started ${monthDay(today)}.`}
      >
        <Month
          today={today}
          periods={[]}
          chosen={lastDay}
          joined={{ start: today, end: lastDay }}
          isRefused={false}
          onChoose={doNothing}
        />
        <Actions name="Save last day" />
      </Sheet>
    </>
  );
}

export function DayAhead() {
  const { start, end } = midPeriod.period;
  return (
    <>
      <CalendarSolid />
      <Drawer open>
        <DrawerContent size="full">
          <header className="flex items-center justify-between gap-3 px-5 pt-2 pb-3">
            <DrawerTitle>Thursday, Dec 31</DrawerTitle>
            <Button variant="secondary" size="compact" className="font-black">
              Done
            </Button>
          </header>
          <section
            aria-labelledby="day-ahead-period"
            className="mx-4 flex flex-col rounded-2xl bg-card px-4 py-1.5 text-card-foreground shadow-card"
          >
            <div className="flex min-h-11 items-center gap-1">
              <h3 id="day-ahead-period" className="flex-1 font-black">
                Period
              </h3>
              <p className="text-md font-extrabold">
                {dateRange(start, end, "short")}
              </p>
              <TextAction className="-mr-3.5">Edit</TextAction>
            </div>
            <p className="pb-2 text-sm leading-[1.45] text-muted-foreground">
              You can log this day from December 31.
            </p>
          </section>
        </DrawerContent>
      </Drawer>
    </>
  );
}
