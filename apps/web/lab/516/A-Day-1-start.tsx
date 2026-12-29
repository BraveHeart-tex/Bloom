import { DraftCalendar } from "./draft-calendar.tsx";
import { DraftDay } from "./draft-day.tsx";

export function InTheDayStart() {
  return (
    <DraftCalendar month="2026-11">
      <DraftDay day="2026-11-14" />
    </DraftCalendar>
  );
}
