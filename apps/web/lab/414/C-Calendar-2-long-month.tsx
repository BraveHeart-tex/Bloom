import { DraftCalendar } from "./draft-calendar.tsx";
import { quietYear } from "./looks.ts";

export function QuietYearLongMonth() {
  return <DraftCalendar month="september" look={quietYear.calendar} />;
}
