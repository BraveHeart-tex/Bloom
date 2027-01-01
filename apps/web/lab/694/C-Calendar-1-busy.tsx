import { DraftCalendar } from "./draft-calendar.tsx";
import { busyMonth } from "./scenes.ts";

export function WindowBusy() {
  return <DraftCalendar scene={busyMonth} look="window" />;
}
