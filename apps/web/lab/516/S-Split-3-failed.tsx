import { DraftCalendar } from "./draft-calendar.tsx";
import { DraftDay } from "./draft-day.tsx";
import { SplitSheet, fromCalendar } from "./draft-split.tsx";
import { between } from "./stretches.ts";

export function SplitFailed() {
  return (
    <DraftCalendar month="2026-11" marked={[between]}>
      <DraftDay day="2026-11-14" marked={between}>
        <SplitSheet
          split={fromCalendar}
          answered={["still-incomplete", "complete"]}
          hasFailed
        />
      </DraftDay>
    </DraftCalendar>
  );
}
