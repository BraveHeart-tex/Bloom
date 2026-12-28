import { markersOnToday } from "./accounts.ts";
import { DraftCalendar } from "./draft-calendar.tsx";
import { weekLines } from "./looks.ts";

export function WeekLinesOnToday() {
  return <DraftCalendar state={markersOnToday} look={weekLines} />;
}
