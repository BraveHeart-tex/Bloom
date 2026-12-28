import { DraftCalendar, TextAt150Percent } from "./draft-calendar.tsx";
import { quietYear } from "./looks.ts";

export function QuietYearEnlargedText() {
  return (
    <>
      <TextAt150Percent />
      <DraftCalendar month="september" look={quietYear.calendar} />
    </>
  );
}
