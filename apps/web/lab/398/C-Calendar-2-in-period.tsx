import { markersInPeriods } from "./accounts.ts";
import { DraftCalendar } from "./draft-calendar.tsx";
import { weekLines } from "./looks.ts";

export function WeekLinesInPeriod() {
  return <DraftCalendar state={markersInPeriods} look={weekLines} />;
}
