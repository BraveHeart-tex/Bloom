import { markersOnToday } from "./accounts.ts";
import { DraftCalendar } from "./draft-calendar.tsx";
import { tucked } from "./looks.ts";

export function TuckedOnToday() {
  return <DraftCalendar state={markersOnToday} look={tucked} />;
}
