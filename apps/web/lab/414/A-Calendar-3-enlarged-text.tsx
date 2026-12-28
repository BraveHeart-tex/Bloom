import { DraftCalendar, TextAt150Percent } from "./draft-calendar.tsx";
import { fitsThePhone } from "./looks.ts";

export function FitsThePhoneEnlargedText() {
  return (
    <>
      <TextAt150Percent />
      <DraftCalendar month="september" look={fitsThePhone.calendar} />
    </>
  );
}
