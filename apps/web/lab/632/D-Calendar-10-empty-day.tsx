import { DraftCalendar } from "./draft-calendar.tsx";
import { emptyDay } from "./scenes.ts";

export function MarksEmptyDay() {
  return <DraftCalendar scene={emptyDay} />;
}
