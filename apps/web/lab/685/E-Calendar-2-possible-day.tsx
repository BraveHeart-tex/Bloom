import { DraftCalendar } from "./draft-calendar.tsx";
import { possibleDay } from "./ovulation.ts";

export function BandPossibleDay() {
  return <DraftCalendar month={possibleDay} look="band" />;
}
