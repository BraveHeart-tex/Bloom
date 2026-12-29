import { DraftCalendar } from "./draft-calendar.tsx";
import { DraftDay } from "./draft-day.tsx";
import { before } from "./stretches.ts";

export function InTheDayMarkedBefore() {
  return (
    <DraftCalendar month="2026-09" marked={[before]}>
      <DraftDay day="2026-09-20" marked={before} />
    </DraftCalendar>
  );
}
