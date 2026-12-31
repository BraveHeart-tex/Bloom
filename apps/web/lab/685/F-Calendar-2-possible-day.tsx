import { DraftCalendar } from "./draft-calendar.tsx";
import { possibleDay } from "./ovulation.ts";

export function OnePossibleDay() {
  return <DraftCalendar month={possibleDay} look="one day" />;
}
