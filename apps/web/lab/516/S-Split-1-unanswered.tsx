import { DraftCalendar } from "./draft-calendar.tsx";
import { DraftDay } from "./draft-day.tsx";
import { SplitFromCalendar } from "./draft-split.tsx";
import { between } from "./stretches.ts";

export function SplitUnanswered() {
  return (
    <DraftCalendar month="2026-11" marked={[between]}>
      <DraftDay day="2026-11-14" marked={between}>
        <SplitFromCalendar />
      </DraftDay>
    </DraftCalendar>
  );
}
