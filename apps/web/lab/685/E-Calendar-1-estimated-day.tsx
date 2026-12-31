import { DraftCalendar } from "./draft-calendar.tsx";
import { likelyDay } from "./ovulation.ts";

export function BandEstimatedDay() {
  return <DraftCalendar month={likelyDay} look="band" />;
}
