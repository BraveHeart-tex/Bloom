import { DraftCalendar } from "./draft-calendar.tsx";
import { onlyToday } from "./scenes.ts";

export function MarksOnlyToday() {
  return <DraftCalendar scene={onlyToday} />;
}
