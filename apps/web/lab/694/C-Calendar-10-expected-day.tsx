import { DraftCalendar } from "./draft-calendar.tsx";
import { expectedDay } from "./scenes.ts";

export function StripsExpectedDay() {
  return <DraftCalendar scene={expectedDay} />;
}
