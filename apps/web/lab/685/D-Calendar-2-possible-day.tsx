import { DraftCalendar } from "./draft-calendar.tsx";
import { possibleDay } from "./ovulation.ts";

export function LinePossibleDay() {
  return <DraftCalendar month={possibleDay} look="line" />;
}
