import { DraftCalendar } from "./draft-calendar.tsx";
import { DraftDay } from "./draft-day.tsx";
import { between } from "./stretches.ts";

export function InTheDayMarked() {
  return (
    <DraftCalendar month="2026-11" marked={[between]}>
      <DraftDay day="2026-11-14" marked={between} />
    </DraftCalendar>
  );
}
