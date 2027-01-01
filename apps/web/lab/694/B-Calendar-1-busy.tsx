import { DraftCalendar } from "./draft-calendar.tsx";
import { busyMonth } from "./scenes.ts";

export function StripBusy() {
  return <DraftCalendar scene={busyMonth} look="strip" />;
}
