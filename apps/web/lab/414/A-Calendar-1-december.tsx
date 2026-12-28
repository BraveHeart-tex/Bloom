import { DraftCalendar } from "./draft-calendar.tsx";
import { fitsThePhone } from "./looks.ts";

export function FitsThePhoneDecember() {
  return <DraftCalendar month="december" look={fitsThePhone.calendar} />;
}
