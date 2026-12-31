import { date } from "../fixtures.ts";
import { DraftCalendar } from "./draft-calendar.tsx";
import { DraftDay } from "./draft-day.tsx";
import { expectedDay } from "./scenes.ts";

export function DayBeforeStart() {
  return (
    <DraftCalendar scene={expectedDay} look="ring">
      <DraftDay
        day={date("2026-12-23")}
        today={expectedDay.today}
        reason="Your period may start December 24."
      />
    </DraftCalendar>
  );
}
