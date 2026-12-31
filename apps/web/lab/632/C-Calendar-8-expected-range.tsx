import { DraftCalendar } from "./draft-calendar.tsx";
import { expectedRange } from "./scenes.ts";

export function UnderlineExpectedRange() {
  return <DraftCalendar scene={expectedRange} look="underline" />;
}
