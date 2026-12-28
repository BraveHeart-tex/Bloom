import { markersInPeriods } from "./accounts.ts";
import { DraftCalendar } from "./draft-calendar.tsx";
import { inside } from "./looks.ts";

export function InsideInPeriod() {
  return <DraftCalendar state={markersInPeriods} look={inside} />;
}
