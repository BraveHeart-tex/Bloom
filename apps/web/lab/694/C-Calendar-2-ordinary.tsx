import { DraftCalendar } from "./draft-calendar.tsx";
import { ordinaryMonth } from "./scenes.ts";

export function StripsOrdinary() {
  return <DraftCalendar scene={ordinaryMonth} />;
}
