import { DraftCalendar } from "./draft-calendar.tsx";
import { busyMonth } from "./scenes.ts";

export function CutOutKeyOpen() {
  return <DraftCalendar scene={busyMonth} look="cutout" isKeyOpen />;
}
