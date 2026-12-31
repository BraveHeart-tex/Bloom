import { DraftCalendar } from "./draft-calendar.tsx";
import { likelyDay } from "./ovulation.ts";

export function OneMarks() {
  return <DraftCalendar month={likelyDay} look="one day" isKeyOpen />;
}
