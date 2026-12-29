import { DraftCalendar } from "./draft-calendar.tsx";
import { after } from "./stretches.ts";

export function CueLatest() {
  return <DraftCalendar month="2026-12" marked={[after]} />;
}
