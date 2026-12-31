import { DraftCalendar } from "./draft-calendar.tsx";
import { underWay } from "./ovulation.ts";

export function BandUnderWay() {
  return <DraftCalendar month={underWay} look="band" />;
}
