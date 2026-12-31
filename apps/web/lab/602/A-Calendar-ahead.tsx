import { BuiltCalendar } from "./built-tab.tsx";
import { midPeriod } from "./story.ts";

export function CalendarAheadFrame() {
  return <BuiltCalendar account={midPeriod} />;
}
