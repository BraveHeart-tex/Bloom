import { DraftCalendar } from "./draft-calendar.tsx";
import { underWay } from "./ovulation.ts";

export function OneUnderWay() {
  return <DraftCalendar month={underWay} look="one day" />;
}
