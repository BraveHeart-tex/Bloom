import { DraftCalendar } from "./draft-calendar.tsx";
import { busyMonth } from "./scenes.ts";

export function UnderlineBusy() {
  return <DraftCalendar scene={busyMonth} look="underline" />;
}
