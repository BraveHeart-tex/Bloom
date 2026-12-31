import { DraftCalendar } from "./draft-calendar.tsx";
import { recordedMonth } from "./scenes.ts";

export function CutOutRecorded() {
  return <DraftCalendar scene={recordedMonth} look="cutout" />;
}
