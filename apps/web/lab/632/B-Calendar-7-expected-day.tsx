import { DraftCalendar } from "./draft-calendar.tsx";
import { expectedDay } from "./scenes.ts";

export function CutOutExpectedDay() {
  return <DraftCalendar scene={expectedDay} look="cutout" />;
}
