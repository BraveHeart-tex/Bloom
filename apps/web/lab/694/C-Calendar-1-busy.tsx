import { DraftCalendar } from "./draft-calendar.tsx";
import { busyMonth } from "./scenes.ts";

export function SoftBusy() {
  return <DraftCalendar scene={busyMonth} look="soft" />;
}
