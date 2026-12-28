import { DraftCalendar } from "./draft-calendar.tsx";
import { oneSmallerTitle } from "./looks.ts";

export function OneSmallerTitleDecember() {
  return <DraftCalendar month="december" look={oneSmallerTitle.calendar} />;
}
