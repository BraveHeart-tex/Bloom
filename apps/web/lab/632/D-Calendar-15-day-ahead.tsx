import { DraftCalendar } from "./draft-calendar.tsx";
import { dayAhead } from "./scenes.ts";

export function MarksDayAhead() {
  return <DraftCalendar scene={dayAhead} />;
}
