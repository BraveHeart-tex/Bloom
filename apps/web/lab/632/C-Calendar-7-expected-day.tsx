import { DraftCalendar } from "./draft-calendar.tsx";
import { expectedDay } from "./scenes.ts";

export function UnderlineExpectedDay() {
  return <DraftCalendar scene={expectedDay} look="underline" />;
}
