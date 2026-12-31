import { DraftCalendar } from "./draft-calendar.tsx";
import { firstDay } from "./scenes.ts";

export function UnderlineFirstDay() {
  return <DraftCalendar scene={firstDay} look="underline" />;
}
