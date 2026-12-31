import { DraftCalendar } from "./draft-calendar.tsx";
import { lastDay } from "./scenes.ts";

export function MarksLastDay() {
  return <DraftCalendar scene={lastDay} />;
}
