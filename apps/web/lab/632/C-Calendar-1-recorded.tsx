import { DraftCalendar } from "./draft-calendar.tsx";
import { recordedMonth } from "./scenes.ts";

export function UnderlineRecorded() {
  return <DraftCalendar scene={recordedMonth} look="underline" />;
}
