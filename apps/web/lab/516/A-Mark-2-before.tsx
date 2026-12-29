import { DraftCalendar } from "./draft-calendar.tsx";
import { DraftDay } from "./draft-day.tsx";
import { MarkSheet } from "./draft-parts.tsx";
import { before } from "./stretches.ts";

export function InTheDayMarkBefore() {
  return (
    <DraftCalendar month="2026-09">
      <DraftDay day="2026-09-20">
        <MarkSheet stretch={before} />
      </DraftDay>
    </DraftCalendar>
  );
}
