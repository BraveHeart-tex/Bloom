import { markersInAdjacentWeeks } from "./accounts.ts";
import { DraftCalendar } from "./draft-calendar.tsx";
import { weekLines } from "./looks.ts";

export function WeekLinesAdjacentWeeks() {
  return <DraftCalendar state={markersInAdjacentWeeks} look={weekLines} />;
}
