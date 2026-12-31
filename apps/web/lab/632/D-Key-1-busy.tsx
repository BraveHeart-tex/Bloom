import { DraftCalendar } from "./draft-calendar.tsx";
import { busyMonth } from "./scenes.ts";

export function SheetBusy() {
  return <DraftCalendar scene={busyMonth} isKeyOpen />;
}
