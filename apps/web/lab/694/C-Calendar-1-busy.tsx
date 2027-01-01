import { DraftCalendar } from "./draft-calendar.tsx";
import { busyMonth } from "./scenes.ts";

export function StripsBusy() {
  return <DraftCalendar scene={busyMonth} />;
}
