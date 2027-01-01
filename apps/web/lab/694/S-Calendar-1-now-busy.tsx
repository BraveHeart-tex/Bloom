import { DraftCalendar } from "../632/draft-calendar.tsx";
import { busyMonth } from "./scenes.ts";

export function NowBusy() {
  return <DraftCalendar scene={busyMonth} />;
}
