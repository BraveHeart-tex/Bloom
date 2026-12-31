import { DraftCalendar } from "./draft-calendar.tsx";
import { lastDay } from "./scenes.ts";

export function RingLastDay() {
  return <DraftCalendar scene={lastDay} look="ring" />;
}
