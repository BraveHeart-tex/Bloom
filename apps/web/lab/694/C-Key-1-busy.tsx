import { DraftCalendar } from "./draft-calendar.tsx";
import { busyMonth } from "./scenes.ts";

export function StripsKeyBusy() {
  return <DraftCalendar scene={busyMonth} isSheetOpen />;
}
