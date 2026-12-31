import { date } from "../fixtures.ts";
import { DraftCalendar } from "./draft-calendar.tsx";
import { DraftDay } from "./draft-day.tsx";
import { afterPeriod } from "./scenes.ts";

export function DayAfterPeriod() {
  return (
    <DraftCalendar scene={afterPeriod} look="ring">
      <DraftDay
        day={date("2026-12-26")}
        today={afterPeriod.today}
        reason="Your period ended December 25."
      />
    </DraftCalendar>
  );
}
