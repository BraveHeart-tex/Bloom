import { DraftCalendar } from "./draft-calendar.tsx";
import { busyMonth } from "./scenes.ts";

export function BandsBusy() {
  return <DraftCalendar scene={busyMonth} look="bands" />;
}
