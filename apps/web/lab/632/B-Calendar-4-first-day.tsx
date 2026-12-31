import { DraftCalendar } from "./draft-calendar.tsx";
import { firstDay } from "./scenes.ts";

export function CutOutFirstDay() {
  return <DraftCalendar scene={firstDay} look="cutout" />;
}
