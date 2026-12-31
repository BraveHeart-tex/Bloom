import { DraftCalendar } from "./draft-calendar.tsx";
import { likelyDay } from "./ovulation.ts";

export function OneEstimatedDay() {
  return <DraftCalendar month={likelyDay} look="one day" />;
}
