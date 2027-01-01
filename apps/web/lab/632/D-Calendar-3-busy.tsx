import { DraftCalendar } from "./draft-calendar.tsx";
import { busyMonth } from "./scenes.ts";

export function MarksBusy() {
  return <DraftCalendar scene={busyMonth} />;
}
