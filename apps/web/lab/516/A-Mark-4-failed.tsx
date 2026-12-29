import { DraftCalendar } from "./draft-calendar.tsx";
import { DraftDay } from "./draft-day.tsx";
import { MarkSheet } from "./draft-parts.tsx";
import { between } from "./stretches.ts";

export function InTheDayMarkFailed() {
  return (
    <DraftCalendar month="2026-11">
      <DraftDay day="2026-11-14">
        <MarkSheet stretch={between} hasFailed />
      </DraftDay>
    </DraftCalendar>
  );
}
