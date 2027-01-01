import { DraftCalendar } from "./draft-calendar.tsx";
import { busyMonth } from "./scenes.ts";

export function CirclesBusy() {
  return <DraftCalendar scene={busyMonth} look="circles" />;
}
