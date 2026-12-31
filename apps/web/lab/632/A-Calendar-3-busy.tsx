import { DraftCalendar } from "./draft-calendar.tsx";
import { busyMonth } from "./scenes.ts";

export function RingBusy() {
  return <DraftCalendar scene={busyMonth} look="ring" />;
}
