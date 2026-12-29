import { DraftCalendar } from "./draft-calendar.tsx";
import { DraftDay } from "./draft-day.tsx";
import { MarkSheet } from "./draft-parts.tsx";
import { after } from "./stretches.ts";

export function InTheDayMarkAfter() {
  return (
    <DraftCalendar month="2026-12">
      <DraftDay day="2026-12-22">
        <MarkSheet stretch={after} />
      </DraftDay>
    </DraftCalendar>
  );
}
