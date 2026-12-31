import { DraftCalendar } from "./draft-calendar.tsx";
import { lastDay } from "./scenes.ts";

export function UnderlineLastDay() {
  return <DraftCalendar scene={lastDay} look="underline" />;
}
