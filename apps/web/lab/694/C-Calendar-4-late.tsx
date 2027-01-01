import { DraftCalendar } from "./draft-calendar.tsx";
import { lateMonth } from "./scenes.ts";

export function StripsLate() {
  return <DraftCalendar scene={lateMonth} />;
}
