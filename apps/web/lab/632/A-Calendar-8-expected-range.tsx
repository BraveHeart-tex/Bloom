import { DraftCalendar } from "./draft-calendar.tsx";
import { expectedRange } from "./scenes.ts";

export function RingExpectedRange() {
  return <DraftCalendar scene={expectedRange} look="ring" />;
}
