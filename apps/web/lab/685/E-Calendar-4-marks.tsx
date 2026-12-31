import { DraftCalendar } from "./draft-calendar.tsx";
import { likelyDay } from "./ovulation.ts";

export function BandMarks() {
  return <DraftCalendar month={likelyDay} look="band" isKeyOpen />;
}
