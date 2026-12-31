import { DraftCalendar } from "./draft-calendar.tsx";
import { expectedDay } from "./scenes.ts";

export function RingExpectedDay() {
  return <DraftCalendar scene={expectedDay} look="ring" />;
}
