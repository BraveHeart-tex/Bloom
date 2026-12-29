import { DraftCalendar } from "./draft-calendar.tsx";
import { MarkSheet } from "./draft-parts.tsx";
import { between } from "./stretches.ts";

export function InTheDayEmptyMonthQuestion() {
  return (
    <DraftCalendar month="2026-11">
      <MarkSheet stretch={between} />
    </DraftCalendar>
  );
}
