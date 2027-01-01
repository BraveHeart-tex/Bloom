import { DraftCalendar } from "./draft-calendar.tsx";
import { nextMonth } from "./scenes.ts";

export function StripsNextMonth() {
  return <DraftCalendar scene={nextMonth} />;
}
