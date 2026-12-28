import { markersInPeriods } from "./accounts.ts";
import { DraftCalendar } from "./draft-calendar.tsx";
import { tucked } from "./looks.ts";

export function TuckedInPeriod() {
  return <DraftCalendar state={markersInPeriods} look={tucked} />;
}
