import { DraftCalendar } from "./draft-calendar.tsx";
import { quietYear } from "./looks.ts";

export function QuietYearDecember() {
  return <DraftCalendar month="december" look={quietYear.calendar} />;
}
