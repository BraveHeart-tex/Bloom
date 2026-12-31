import { DraftCalendar } from "./draft-calendar.tsx";
import { firstDay } from "./scenes.ts";

export function RingFirstDay() {
  return <DraftCalendar scene={firstDay} look="ring" />;
}
