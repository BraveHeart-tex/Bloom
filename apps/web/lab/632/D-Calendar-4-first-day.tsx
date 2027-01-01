import { DraftCalendar } from "./draft-calendar.tsx";
import { firstDay } from "./scenes.ts";

export function MarksFirstDay() {
  return <DraftCalendar scene={firstDay} />;
}
