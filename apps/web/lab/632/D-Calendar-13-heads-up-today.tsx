import { DraftCalendar } from "./draft-calendar.tsx";
import { headsUpToday } from "./scenes.ts";

export function MarksHeadsUpToday() {
  return <DraftCalendar scene={headsUpToday} />;
}
