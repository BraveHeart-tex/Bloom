import { markersInAdjacentWeeks } from "./accounts.ts";
import { DraftCalendar } from "./draft-calendar.tsx";
import { tucked } from "./looks.ts";

export function TuckedAdjacentWeeks() {
  return <DraftCalendar state={markersInAdjacentWeeks} look={tucked} />;
}
