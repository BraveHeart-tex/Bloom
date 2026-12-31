import { DraftCalendar } from "./draft-calendar.tsx";
import { likelyDay } from "./ovulation.ts";

export function LineMarks() {
  return <DraftCalendar month={likelyDay} look="line" isKeyOpen />;
}
