import { DraftCalendar } from "./draft-calendar.tsx";
import { recordedMonth } from "./scenes.ts";

export function MarksRecorded() {
  return <DraftCalendar scene={recordedMonth} />;
}
