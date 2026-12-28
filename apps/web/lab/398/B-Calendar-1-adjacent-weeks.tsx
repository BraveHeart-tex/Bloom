import { markersInAdjacentWeeks } from "./accounts.ts";
import { DraftCalendar } from "./draft-calendar.tsx";
import { inside } from "./looks.ts";

export function InsideAdjacentWeeks() {
  return <DraftCalendar state={markersInAdjacentWeeks} look={inside} />;
}
