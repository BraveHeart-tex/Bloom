import { DraftCalendar } from "./draft-calendar.tsx";
import { fitsThePhone } from "./looks.ts";

export function FitsThePhoneLongMonth() {
  return <DraftCalendar month="september" look={fitsThePhone.calendar} />;
}
