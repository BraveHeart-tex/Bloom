import { DraftCalendar, TextAt150Percent } from "./draft-calendar.tsx";
import { oneSmallerTitle } from "./looks.ts";

export function OneSmallerTitleEnlargedText() {
  return (
    <>
      <TextAt150Percent />
      <DraftCalendar month="september" look={oneSmallerTitle.calendar} />
    </>
  );
}
