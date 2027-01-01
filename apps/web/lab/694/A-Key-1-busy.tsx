import { DraftCalendar } from "./draft-calendar.tsx";
import { busyMonth } from "./scenes.ts";

export function CirclesKeyBusy() {
  return <DraftCalendar scene={busyMonth} isSheetOpen />;
}
