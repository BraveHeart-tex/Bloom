import { DraftCalendar } from "./draft-calendar.tsx";
import { DraftDay } from "./draft-day.tsx";
import { RemoveSheet } from "./draft-parts.tsx";
import { between } from "./stretches.ts";

export function InTheDayRemove() {
  return (
    <DraftCalendar month="2026-11" marked={[between]}>
      <DraftDay day="2026-11-14" marked={between}>
        <RemoveSheet stretch={between} />
      </DraftDay>
    </DraftCalendar>
  );
}
