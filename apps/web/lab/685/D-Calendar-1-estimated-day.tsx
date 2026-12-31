import { DraftCalendar } from "./draft-calendar.tsx";
import { likelyDay } from "./ovulation.ts";

export function LineEstimatedDay() {
  return <DraftCalendar month={likelyDay} look="line" />;
}
