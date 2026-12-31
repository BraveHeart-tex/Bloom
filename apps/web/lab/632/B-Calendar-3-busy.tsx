import { DraftCalendar } from "./draft-calendar.tsx";
import { busyMonth } from "./scenes.ts";

export function CutOutBusy() {
  return <DraftCalendar scene={busyMonth} look="cutout" />;
}
