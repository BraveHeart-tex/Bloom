import { DraftCalendar } from "../632/draft-calendar.tsx";
import { ordinaryMonth } from "./scenes.ts";

export function NowOrdinary() {
  return <DraftCalendar scene={ordinaryMonth} />;
}
