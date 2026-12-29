import { DraftCalendar } from "./draft-calendar.tsx";
import { DraftDay } from "./draft-day.tsx";
import { after } from "./stretches.ts";

export function InTheDayMarkedLatest() {
  return (
    <DraftCalendar month="2026-12" marked={[after]}>
      <DraftDay day="2026-12-22" marked={after} />
    </DraftCalendar>
  );
}
