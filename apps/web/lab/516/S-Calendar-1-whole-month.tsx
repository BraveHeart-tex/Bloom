import { DraftCalendar } from "./draft-calendar.tsx";
import { between } from "./stretches.ts";

export function CueWholeMonth() {
  return <DraftCalendar month="2026-11" marked={[between]} />;
}
