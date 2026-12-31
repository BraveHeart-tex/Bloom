import { DraftCalendar } from "./draft-calendar.tsx";
import { lastDay } from "./scenes.ts";

export function CutOutLastDay() {
  return <DraftCalendar scene={lastDay} look="cutout" />;
}
