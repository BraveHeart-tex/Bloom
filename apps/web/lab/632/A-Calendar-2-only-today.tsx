import { DraftCalendar } from "./draft-calendar.tsx";
import { onlyToday } from "./scenes.ts";

export function RingOnlyToday() {
  return <DraftCalendar scene={onlyToday} look="ring" />;
}
