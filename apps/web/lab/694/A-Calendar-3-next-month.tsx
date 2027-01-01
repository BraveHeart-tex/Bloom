import { DraftCalendar } from "./draft-calendar.tsx";
import { nextMonth } from "./scenes.ts";

export function CirclesNextMonth() {
  return <DraftCalendar scene={nextMonth} />;
}
