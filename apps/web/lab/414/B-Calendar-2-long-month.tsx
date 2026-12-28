import { DraftCalendar } from "./draft-calendar.tsx";
import { oneSmallerTitle } from "./looks.ts";

export function OneSmallerTitleLongMonth() {
  return <DraftCalendar month="september" look={oneSmallerTitle.calendar} />;
}
