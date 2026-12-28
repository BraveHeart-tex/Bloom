import { markersOnToday } from "./accounts.ts";
import { DraftCalendar } from "./draft-calendar.tsx";
import { inside } from "./looks.ts";

export function InsideOnToday() {
  return <DraftCalendar state={markersOnToday} look={inside} />;
}
